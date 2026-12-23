import { execFileSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'rolldown/parseAst'
import { bindings } from './game-bindings.ts'

type Node = { type: string; start: number; end: number }
type Property = Node & { key: Node; value: Node & { params: Node[]; body: Node } }
type Call = Node & { callee: Node; arguments: Node[] }
const slice = (source: string, node: Node) => source.slice(node.start, node.end)
function walk(value: unknown, visit: (node: Node, scope: boolean) => void, scope = false) {
  if (!value || typeof value !== 'object') return
  const node = value as Node & { params?: { name: string }[] }
  if (node.params?.some((param) => param.name === 'simulation')) scope = true
  if (node.type) visit(node, scope)
  for (const child of Object.values(value)) walk(child, visit, scope)
}

function parse(source: string) {
  return parseAst(source, { lang: 'ts' })
}

function traits(source: string) {
  const names: string[] = []
  walk(parse(source), (node) => {
    if (node.type !== 'VariableDeclarator') return
    const { id, init } = node as Node & { id: Node; init?: Call }
    if (init?.type === 'CallExpression' && /^(?:core\.)?(?:trait|relation)$/.test(slice(source, init.callee)))
      names.push(slice(source, id))
  })
  return names
}

type Edit = { start: number; end: number; value: string }
function apply(source: string, edits: Edit[]) {
  for (const { start, end, value } of edits.toSorted((left, right) => right.start - left.start))
    source = source.slice(0, start) + value + source.slice(end)
  return source
}

function definition(source: string, names: string[]) {
  const edits: Edit[] = []
  const text = (node: Node) => slice(source, node)
  const prefix = source.includes('import * as core ') ? 'core.' : ''
  walk(parse(source), (node) => {
    if (node.type !== 'ObjectExpression') return
    const properties = (node as Node & { properties: Property[] }).properties
    const get = (key: string) => properties.find((item) => item.key && text(item.key) === key)
    const init = get('init'),
      update = get('update'),
      draw = get('draw'),
      systems = get('systems')
    if (!init || !update) return
    const type = source.slice(0, node.start).match(/(?:core\.)?Game<([^\n]+)>(?: = | => \(| \{\n[^]*?return )$/)?.[1]
    if (!type) throw Error('Missing game state type at ' + text(init))
    const start = text(init)
      .replace(/^init\b/, 'start')
      .replace('start(_, world) {', 'start(_, simulation) {const world = simulation.entities;')
      .replace('start(start) {', 'start(start, simulation) {')
    const body = text(update.value.body)
      .replace(/return state\s*}$/, '}')
      .replace(/const \{ world, game:/g, 'const world = simulation.entities; const { game:')
    const tick =
      body === 'state'
        ? ''
        : 'onTick: [(simulation) => {' +
          (/\bstate\b/.test(body) ? 'const state = simulation.state;' : '') +
          body.slice(1, -1) +
          '}],'
    let groups = systems ? text(systems.value).slice(1, -1) : ''
    if (draw && text(draw) !== 'draw() {}') {
      const params = draw.value.params?.map(text) ?? []
      let frame = text(draw.value)
      if (draw.value.body) {
        const world = /\bworld\b/.test(text(draw.value.body))
        const first = params[0]?.replace(/world,?\s*/, '').replace(/^\{\s*\}$/, '_state') ?? '_state'
        const args = world ? first + ', _inputs, simulation' : params.join()
        frame =
          '(' +
          args +
          ') => {' +
          (world && params[0]?.includes('world') ? 'const world = simulation.entities;' : '') +
          text(draw.value.body).slice(1, -1) +
          '}'
      }
      const entry = prefix + "set('draw', [" + frame + '])'
      groups = text(draw).startsWith('draw()')
        ? groups + 'onPrepare:[' + frame + '],'
        : groups.includes('draw: [')
          ? groups.replace('draw: [', 'draw: [' + entry + ',')
          : groups + 'draw: [' + entry + '],'
    }
    const extra = properties
      .filter((item) => ![init, update, draw, systems].includes(item))
      .map(text)
      .join(',')
    const options = 'traits:[' + names.join() + '],kinds:[],versions:[],'
    const value =
      prefix +
      'defineGame<[], ' +
      type +
      '>({' +
      options +
      (extra ? extra + ',' : '') +
      start +
      ',systems:{' +
      tick +
      groups +
      '}})'
    edits.push({ start: node.start, end: node.end, value })
  })
  if (!edits.length) return source
  return apply(source, edits)
    .replace(/: (?:core\.)?Game<(.+)> = /g, ' = ')
    .replace(/: core\.Game<(.+)>/g, ': core.GameDefinition<$1>')
}

export function migrateCalls(source: string, kinds: Map<string, string>, report: (call: string) => void) {
  const edits: Edit[] = []
  const text = (node: Node) => slice(source, node)
  const literal = (node: Node) => (node.type === 'Literal' ? text(node).slice(1, -1) : undefined)
  walk(parse(source), (node, scope) => {
    if (node.type === 'MemberExpression' && text(node) === 'state.world') {
      if (scope) edits.push({ ...node, value: 'simulation.entities' })
      else report(text(node))
    }
    if (node.type !== 'CallExpression') return
    const { callee, arguments: args } = node as Call
    if (!['content', 'state.store.setKey'].includes(text(callee))) return
    if (!scope) return report(text(node))
    const argument = args[0]!
    if (text(callee) === 'state.store.setKey') {
      const key = text(argument).match(/^['"](\w+)['"]$/)?.[1]
      if (!key || !args[1]) return report(text(node))
      edits.push(
        { start: node.start, end: args[1].start, value: 'simulation.game.' + key + ' = ' },
        { start: args[1].end, end: node.end, value: '' },
      )
      return
    }
    const id = argument as Node & { consequent: Node; alternate: Node }
    const values = id.type === 'ConditionalExpression' ? [id.consequent, id.alternate] : [id]
    const ids = values.map((value) => kinds.get(literal(value) ?? ''))
    if (!ids[0] || new Set(ids).size !== 1) return report(text(node))
    edits.push({
      start: node.start,
      end: argument.start,
      value: 'simulation.' + source.slice(node.start, argument.start) + "'" + ids[0] + "', ",
    })
  })
  return apply(source, edits)
}

const read = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
function kindsFor(root: string, project: string) {
  const kinds = new Map<string, string>()
  const manifest = join(root, project, 'public/automata.json')
  if (existsSync(manifest)) for (const { id, kind } of JSON.parse(read(manifest)).content ?? []) kinds.set(id, kind)
  // The journeys add files to temporary copies of the fixture.
  if (project.endsWith('test-game'))
    for (const file of ['lib/market', 'lib/map', 'lib/difficulty', 'lib/pack', 'journeys/journal.spec']) {
      const source = read(join(root, 'packages/shell/tests', file + '.ts'))
      walk(parse(source), (node) => {
        if (node.type !== 'ObjectExpression') return
        const fields = new Map(
          (node as Node & { properties: Property[] }).properties
            .filter((item) => item.key)
            .map((item) => [slice(source, item.key), slice(source, item.value)]),
        )
        const kind = fields.get('kind'),
          id = fields.get('id')
        if (kind?.startsWith("'") && id?.startsWith("'")) kinds.set(id.slice(1, -1), kind.slice(1, -1))
      })
    }
  return kinds
}

const drawing3D = new Set([
  'drawBox3D',
  'drawPlane3D',
  'drawCapsule3D',
  'drawScene3D',
  'drawModel3D',
  'drawFigure3D',
  'drawLandingMark3D',
  'drawPuff3D',
  'drawContactPool3D',
  'listenFromShot3D',
  'camera3D',
  'light3D',
  'clear3D',
  'beautify3D',
])
const drawing = new Set([
  'clear2D',
  'view2D',
  'uncoveredView2D',
  'screenSize',
  'rendererName2D',
  'frameStats',
  'drawCircle2D',
  'drawLine2D',
  'drawRect2D',
  'drawSprite2D',
  'drawText2D',
])
const queries = new Set(['isDown', 'wasPressed', 'heldTicks', 'stick'])
const replacesState = new Set(['win', 'lose', 'random', 'chance', 'timerAfter', 'timerDone', 'timerLeft', 'timerShare'])
const families = new Set([
  'listenFrom3D',
  ...queries,
  ...replacesState,
  'checkpoint',
  'slowMotion',
  'takePress',
  'playSound',
  'playMusic',
  'stopMusic',
  'playBackground',
  'stopBackground',
  'buzz',
  'feedback',
  'shake',
  'hitFlash',
  'hitMark',
  'rumble',
  'fade',
  'signpost',
  'death',
  'popup',
  'notice',
  'cue',
  'hint',
  'marker',
  'hudEvent',
  'hudWhile',
  'inReach',
])

type Syntax = Node & {
  name?: string
  params?: Syntax[]
  body?: Syntax[]
  key?: Syntax
  declarations?: { id: Syntax; init?: Syntax }[]
  id?: Syntax
  source?: { value: string }
  specifiers?: { local: { name: string }; imported?: { name: string } }[]
  object?: Syntax
  property?: Syntax
  callee?: Syntax
  arguments?: Syntax[]
}

/** Step 1 follows core, 2D and 3D imports, including aliases, without touching methods on unrelated objects. */
export function addSimulationArgument(source: string, report: (call: string) => void) {
  const tree = parse(source) as unknown as Syntax
  const imports = new Map<string, string>()
  for (const statement of tree.body ?? []) {
    if (
      statement.type !== 'ImportDeclaration' ||
      !/^(?:@automataframework\/(?:core|2d|3d)|(?:\.\.\/)+src\/(?:index|requests\/[\w-]+)\.ts)$/.test(
        statement.source!.value,
      )
    )
      continue
    const entry = statement.source!.value
    const calls = entry === '@automataframework/2d' ? drawing : entry === '@automataframework/3d' ? drawing3D : families
    for (const specifier of statement.specifiers ?? [])
      if (!specifier.imported || calls.has(specifier.imported.name))
        imports.set(
          specifier.local.name,
          specifier.imported?.name ?? (calls === drawing ? '2d.*' : calls === drawing3D ? '3d.*' : '*'),
        )
  }
  if (!imports.size) return source
  const edits: Edit[] = []
  function visit(value: unknown, scope: Map<string, string>, preparing = false) {
    if (!value || typeof value !== 'object') return
    const node = value as Syntax
    if (node.type === 'Property' && node.key?.name === 'onPrepare') preparing = true
    const names = [...(node.params ?? [])]
    const created = new Set<Syntax>()
    if (node.type === 'BlockStatement' || node.type === 'Program')
      for (const statement of node.body ?? []) {
        if (statement.type === 'FunctionDeclaration' && statement.id) names.push(statement.id)
        for (const { id, init } of statement.declarations ?? []) {
          names.push(id)
          if (
            init?.type === 'CallExpression' &&
            ['createSimulation', 'testSimulation'].includes(init.callee?.name ?? '')
          )
            created.add(id)
        }
      }
    if (names.length) {
      scope = new Map(scope)
      for (const id of names)
        if (id.name) {
          const typed = slice(source, id).match(/^\w+\s*:\s*(?:\w+\.)?(SimulationView|Simulation|Renderer)\b/)?.[1]
          if (typed) scope.set(id.name, typed)
          else if (created.has(id)) scope.set(id.name, 'Simulation')
          else if (id.name === 'renderer' && node.params?.includes(id) && !slice(source, id).includes(':'))
            scope.set(id.name, 'Renderer')
          else if (id.name === 'simulation' && node.params?.includes(id) && !slice(source, id).includes(':'))
            scope.set(id.name, preparing ? 'SimulationView' : 'Simulation')
          else scope.delete(id.name)
        }
    }
    if (node.type === 'CallExpression') {
      const callee = node.callee!
      const namespace = scope.get(callee.object?.name ?? '')
      const name = callee.name ? scope.get(callee.name) : callee.property?.name
      const calls = namespace === '2d.*' ? drawing : namespace === '3d.*' ? drawing3D : families
      const imported = callee.name
        ? name && (families.has(name) || drawing.has(name) || drawing3D.has(name))
        : (namespace === '*' || namespace === '2d.*' || namespace === '3d.*') && name && calls.has(name)
      if (name && imported) {
        const first = node.arguments![0]
        const owners = [...scope].filter(([, kind]) =>
          drawing.has(name) || drawing3D.has(name) || name === 'listenFrom3D'
            ? kind === 'Renderer'
            : kind === 'Simulation' || (queries.has(name) && kind === 'SimulationView'),
        )
        const owner = owners.length === 1 ? owners[0]![0] : undefined
        if (!first || !owners.some(([id]) => id === slice(source, first))) {
          if (!owner) report(slice(source, node))
          else if (first && (replacesState.has(name) || name === 'inReach'))
            edits.push({ start: first.start, end: first.end, value: owner })
          else {
            const start = first?.start ?? node.end - 1
            edits.push({ start, end: start, value: owner + (first ? ', ' : '') })
          }
        }
      }
    }
    for (const child of Object.values(value)) visit(child, scope, preparing)
  }
  visit(tree, imports)
  return apply(source, edits)
}

function migrate(root: string) {
  const examples = 'packages/examples-3d'
  const projects = [
    'packages/sample-3d',
    ...readdirSync(join(root, examples))
      .filter((name) => existsSync(join(root, examples, name, 'src/main.ts')))
      .toSorted()
      .map((name) => examples + '/' + name),
    'packages/create-automata/template',
    'packages/create-automata/template-3d',
    'packages/shell/tests/fixtures/test-game',
  ]
  const changes = new Map<string, string>()
  for (const project of projects) {
    const kinds = kindsFor(root, project)
    const files = globSync('src/**/*.ts', { cwd: join(root, project) })
      .toSorted()
      .map((file) => project + '/' + file.replaceAll('\\', '/'))
    if (files.some((file) => /\bdefineGame</.test(read(join(root, file))))) continue
    if (project.endsWith('sample-3d')) files.push(project + '/tests/features/player/figure.test.ts')
    if (project.endsWith('capsule')) files.push(project + '/tests/course-replay.ts')
    const names = files.flatMap((file) => traits(read(join(root, file))))
    for (const file of files) {
      const source = read(join(root, file))
      if (file.endsWith('figure.test.ts')) {
        changes.set(
          file,
          source
            .replace('import { newState,', 'import { contentSet, createEngine, createSimulation, newState,')
            .replace(
              'const scene = harbour().scene',
              'using simulation = createSimulation(plan,contentSet(own),start)\n    const scene = harbour(simulation).scene',
            )
            .replace(
              'const start = { players:',
              'const {plan} = await createEngine().build()\nconst start = { players:',
            ),
        )
        continue
      }
      if (file.endsWith('course-replay.ts')) {
        changes.set(
          file,
          source
            .replace('import { createContext,', 'import { gameFromPlan, createContext,')
            .replace('...game,', '...gameFromPlan({...game,systems:{}}),'),
        )
        continue
      }
      const migrated = definition(source, file.endsWith('helpers-agree.ts') ? [] : names)
      const prepared = bindings(file, migrated)
      const result = migrateCalls(prepared, kinds, (call) =>
        console.warn(file + ' needs a simulation or kind for ' + call),
      )
      if (result !== source) changes.set(file, result)
    }
  }
  for (const file of globSync('packages/**/*.ts', {
    cwd: root,
    exclude: ['**/node_modules/**', '**/dist/**', '**/compiled/**', '**/*.d.ts'],
  })) {
    const path = file.replaceAll('\\', '/')
    const source = changes.get(path) ?? read(join(root, path))
    const result = addSimulationArgument(source, (call) =>
      console.warn(path + ' needs a simulation or renderer for ' + call),
    )
    if (result !== source) changes.set(path, result)
  }
  for (const [file, result] of changes) {
    const formatted = execFileSync('bun', ['fmt', '--stdin-filepath=' + file], { input: result, encoding: 'utf8' })
    parse(formatted)
    writeFileSync(join(root, file), formatted)
  }
  console.log(projects.length + ' projects, ' + changes.size + ' files changed')
}
if (import.meta.main) migrate(process.argv[2] ?? '.')
