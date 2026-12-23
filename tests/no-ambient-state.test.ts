import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { posix as path } from 'node:path'
import { parseSync } from 'rolldown/utils'
import { references } from '../scripts/module-paths.ts'

const paths: Record<string, string[]> = JSON.parse(readFileSync('tsconfig.json', 'utf8')).compilerOptions.paths
function resolve(file: string, value: string) {
  if (value.startsWith('.')) return path.join(path.dirname(file), value.split('?')[0]!)
  for (const [alias, targets] of Object.entries(paths)) {
    const [prefix, suffix] = alias.split('*')
    if (suffix === undefined ? value !== prefix : !value.startsWith(prefix!) || !value.endsWith(suffix)) continue
    const wildcard = value.slice(prefix!.length, value.length - (suffix?.length ?? 0))
    return path.normalize(targets[0]!.replace('*', wildcard))
  }
}

function reachable() {
  const pending = new Set([
    'packages/core/src/runtime/tick.ts',
    'packages/core/src/simulation/run.ts',
    'packages/core/src/replay/plays.ts',
    'packages/core/src/rollback/session.ts',
  ])
  for (const file of new Bun.Glob('packages/**/src/{game,play,simulation}.ts').scanSync('.')) {
    const name = file.replaceAll('\\', '/')
    if (!name.includes('/node_modules/')) pending.add(name)
  }
  for (const file of new Bun.Glob('packages/examples-3d/*/src/main.ts').scanSync('.'))
    pending.add(file.replaceAll('\\', '/'))
  const files = new Map<string, string>()
  for (const file of pending) {
    if (!/\.[jt]s$/.test(file) || !existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    files.set(file, text)
    for (const { value } of references(file, text)) {
      // Several examples still put their Game next to startGame. The shell calls the simulation, never the reverse.
      if (file.startsWith('packages/examples-3d/') && value === '@automataframework/shell') continue
      const target = resolve(file, value)
      if (target) pending.add(target)
    }
  }
  return files
}

type Node = { type: string; start: number; end: number; [key: string]: unknown }
const globals = new Set(['Date', 'performance', 'setTimeout', 'fetch', 'crypto'])
function ambient(file: string, source: string) {
  const { program, errors } = parseSync(file, source)
  if (errors.length) throw Error(file + ': ' + errors[0]!.message)
  const found: string[] = []
  const scopes: string[][] = []
  function visit(value: unknown, local = false, property = false) {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) {
      for (const child of value) visit(child, local)
      return
    }
    const node = value as Node
    if (!node.type) return
    const text = source.slice(node.start, node.end)
    if (node.type.startsWith('TS')) {
      visit(node.expression, local)
      return
    }
    const block = node.type === 'BlockStatement' || node.type === 'Program'
    if (block)
      scopes.push(
        (node.body as Node[]).flatMap((statement) =>
          statement.type === 'VariableDeclaration'
            ? (statement.declarations as Node[]).map((declaration) => (declaration.id as Node).name as string)
            : [],
        ),
      )
    if (node.type === 'Identifier' && !property && globals.has(text) && !scopes.some((scope) => scope.includes(text)))
      found.push(text)
    if (node.type === 'MemberExpression') {
      const object = node.object as Node
      const member = node.property as Node
      const name = source.slice(member.start, member.end).replaceAll(/['"]/g, '')
      const owner = source.slice(object.start, object.end)
      if (owner === 'Math' && name === 'random') found.push('Math.random')
      if (['window', 'globalThis', 'self'].includes(owner) && globals.has(name)) found.push(name)
    }
    if (!local && node.type === 'VariableDeclaration') {
      for (const variable of node.declarations as Node[]) {
        const id = variable.id as Node
        const name = source.slice(id.start, id.end).split(':')[0]
        const initial = variable.init as Node | undefined
        const expression = initial ? source.slice(initial.start, initial.end) : ''
        if (node.kind !== 'const') found.push(node.kind + ' ' + name)
        else if (
          /^new\s+(Map|Set|WeakMap|WeakSet|Array)\b|^Array(?:\(|\.from\b|\.of\b)/.test(expression) ||
          (expression.startsWith('[') && !expression.endsWith('as const'))
        )
          found.push('mutable ' + name)
      }
    }
    const inside = local || ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type)
    for (const [key, child] of Object.entries(node)) {
      if (key === 'typeAnnotation' || key === 'typeParameters') continue
      visit(child, inside, (key === 'property' || key === 'key') && !node.computed)
    }
    if (block) scopes.pop()
  }
  visit(program)
  return found.map((item) => file.replace('packages/', '').replace('/src/', '/') + ' ' + item)
}

test('only identified legacy state remains reachable from simulations', () => {
  const found = [...reachable()].flatMap(([file, source]) => ambient(file, source)).toSorted()
  const baseline: string[] = []
  function allow(file: string, reason: string, ...items: string[]) {
    expect(reason.length).toBeGreaterThan(0)
    for (const item of items) baseline.push(file + ' ' + item)
  }
  allow('2d/draw/shapes.ts', 'Circle texture retained by the old drawer', 'let disc')
  allow('2d/draw/sprites.ts', 'Fallback image for sprites', 'let placeholder')
  allow('2d/draw/text.ts', 'Canvas for measuring text', 'let paper')
  allow('2d/renderer/color.ts', 'Parsed colours and warnings', 'mutable cache', 'mutable warned')
  allow('2d/renderer/frame-count.ts', 'Display frame counter', 'performance')
  allow('2d/renderer/renderer.ts', 'Renderer profiling clocks', 'performance', 'performance', 'performance')
  allow('2d/stage/edge.ts', 'Edge animation clock', 'performance')
  allow('3d/cameras/controls.ts', 'Default camera bindings', 'mutable controls3D')
  allow('3d/effects/check.ts', 'Source locations for effect errors', 'mutable located')
  allow('3d/figure-content/check.ts', 'Source locations for figure errors', 'mutable located')
  allow('3d/figure-draw/figures.ts', 'Figure draw bindings', 'mutable bindings')
  allow('3d/gpu/lifetime.ts', 'GPU resource owners', 'mutable owners')
  allow('3d/look/automata.ts', 'Default colour tuning', 'mutable tuning')
  allow('3d/pose/solver.ts', 'Computed rig landmarks', 'mutable cache')
  allow('3d/scene/check.ts', 'Source locations for scene errors', 'mutable located')
  allow('3d/stage/run.ts', 'Stage file loader', 'fetch')
  allow('3d/stage/stage.ts', 'Frame timing for the stage', 'performance')
  allow('3d/surfaces/inspect.ts', 'Fullscreen geometry', 'mutable corners')
  allow('3d/surfaces/plain.ts', 'Programs per backend', 'mutable scenePrograms')
  allow('characters-3d/gait/pair.ts', 'Default palm offsets', 'mutable palms')
  allow('core/content-set/registry.ts', 'JSON schema vocabulary', 'mutable keywords')
  allow('core/content/upgrade.ts', 'Legacy upgrade registry', 'mutable steps')
  allow('core/saves/version.ts', 'Legacy save migration registry', 'mutable steps')
  allow('core/world/context.ts', 'Legacy context and lazy Koota world slots', 'let current', 'mutable worlds')
  allow('core/world/traits.ts', 'Legacy trait names for saves and restores', 'mutable byName', 'mutable byTrait')
  allow('examples-3d/capsule/course.ts', 'Course asset loader', 'fetch')
  allow(
    'examples-3d/figure/main.ts',
    'Viewer modes, camera and figure selection',
    'let current',
    'let figures',
    'let stage',
    'let { inspecting, hidden }',
    'let { view, mode, yaw, pitch, subject, pair }',
    'mutable modes',
    'mutable stations',
  )
  allow(
    'examples-3d/looks/main.ts',
    'Asset loading, stage, camera and display options',
    'fetch',
    'fetch',
    'let [yaw, pitch]',
    'let sky',
    'let stage',
    'let tick',
    'mutable feet',
    'mutable figures',
    'mutable flags',
  )
  allow(
    'examples-3d/modern/main.ts',
    'Scene loading and lighting tables',
    'fetch',
    'fetch',
    'fetch',
    'let stage',
    'mutable contactPools',
    'mutable points',
  )
  allow('examples-3d/orbit/room.ts', 'Room and waymark loading', 'fetch', 'fetch')
  allow(
    'examples-3d/physics/main.ts',
    'Stage, scene loading and contact shadows',
    'fetch',
    'let stage',
    'mutable bench',
    'mutable contactPools',
  )
  allow('examples-3d/pose/play.ts', 'Pose asset loader', 'fetch')
  allow(
    'examples-3d/props/main.ts',
    'Scene loading, camera and display state',
    'fetch',
    'fetch',
    'fetch',
    'fetch',
    'let level',
    'let pitch',
    'let tick',
    'let visible',
    'let yaw',
    'mutable contactPools',
    'mutable feet',
  )
  allow(
    'examples-3d/seams/main.ts',
    'Materials, joints and palette choices',
    'mutable builtIns',
    'mutable joints',
    'mutable looks',
    'mutable natural',
    'mutable painted',
    'mutable tinted',
  )
  allow(
    'examples-3d/sectors/main.ts',
    'Streaming, viewer movement and stage state',
    'fetch',
    'fetch',
    'fetch',
    'let [yaw, pitch]',
    'let across',
    'let forward',
    'let sky',
    'let stage',
    'let tick',
    'let view',
    'mutable contactPools',
    'mutable feet',
    'mutable figures',
    'mutable shaft',
  )
  allow(
    'examples-3d/troupe/main.ts',
    'Face assets, animation frame and stage',
    'fetch',
    'fetch',
    'let frame',
    'let stage',
    'mutable faces',
  )
  allow(
    'examples-3d/world/main.ts',
    'World assets, actor and camera state',
    'fetch',
    'fetch',
    'let actor',
    'let here',
    'let pitch',
    'let tick',
    'let yaw',
  )
  allow('extensions/levels/schema.ts', 'Source locations for level errors', 'mutable locations')
  allow('modern-3d/features/gpu-timing/time.ts', 'GPU profiler clock', 'performance')
  allow('modern-3d/features/image-light/cube.ts', 'Sky texture cache', 'mutable skies')
  allow('modern-3d/features/image-light/energy.ts', 'Integrated light lookup by roughness', 'mutable cache')
  allow('modern-3d/features/light-clusters/bounds.ts', 'Cached cluster bounds', 'mutable bounds')
  allow('sample-3d/features/settings/settings.ts', 'Sample extension list', 'mutable extensions')
  allow(
    'shell/tests/fixtures/test-game/game.ts',
    'Test game colour provider and registration flag',
    'let colours',
    'let registered',
  )
  allow('vintage-3d/features/rain/rain.ts', 'Rain particle pool', 'let particles')
  allow('vintage-3d/features/sun-shadow/pass.ts', 'Shadow shader cache', 'mutable casters')
  allow('worlds/agents/links.ts', 'Agent link diagnostics', 'mutable locations')
  allow('worlds/environment/check.ts', 'Environment link diagnostics', 'mutable locations')
  allow('worlds/index.ts', 'World link check list', 'mutable worldLinks3D')
  allow('worlds/play/links.ts', 'Area link diagnostics', 'mutable locations')
  // Remove each exception with its source. A new site cannot replace an old one at the same count.
  expect(baseline).toHaveLength(117)
  expect(found).toEqual(baseline.toSorted())
})

test('the ratchet distinguishes declarations and clocks from comments, types and local storage', () => {
  const source = `
 export let mutable = 1
 const registry = new Map(), names = new Set(), worlds = new WeakMap(), items: string[] = []
 const fixed = ['item'] as const
 type Stamp = Date
 // performance.now()
 function play(){let local = []; const cache = new Map()
   return [Math.random(),new Date(),performance.now(),setTimeout,fetch,globalThis.crypto]
 }
 `
  expect(ambient('entry.ts', source)).toEqual(
    [
      'let mutable',
      'mutable registry',
      'mutable names',
      'mutable worlds',
      'mutable items',
      'Math.random',
      'Date',
      'performance',
      'setTimeout',
      'fetch',
      'crypto',
    ].map((item) => 'entry.ts ' + item),
  )
})
