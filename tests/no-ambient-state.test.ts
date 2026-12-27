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
    ...new Bun.Glob('packages/2d/src/light/**/*.ts').scanSync('.'),
    'packages/core/src/runtime/tick.ts',
    'packages/core/src/simulation/run.ts',
    'packages/core/src/replay/plays.ts',
    'packages/core/src/rollback/session.ts',
  ])
  for (const file of new Bun.Glob('packages/**/src/{game,play,simulation}.ts').scanSync('.')) {
    const name = file.replaceAll('\\', '/')
    if (!name.includes('/node_modules/')) pending.add(name)
  }
  for (const entry of ['packages/examples-3d/*/src/main.ts', 'packages/create-automata/template*/src/main.ts'])
    for (const file of new Bun.Glob(entry).scanSync('.')) pending.add(file.replaceAll('\\', '/'))
  const files = new Map<string, string>()
  for (const file of pending) {
    if (!/\.[jt]s$/.test(file) || !existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    files.set(file, text)
    for (const { value } of references(file, text)) {
      // A main.ts can hold its game next to startGame. The shell calls the simulation, never the reverse.
      if (/^packages\/(examples-3d|create-automata)\//.test(file) && value === '@automataframework/shell') continue
      const target = resolve(file, value)
      if (target) pending.add(target)
    }
  }
  return files
}

type Node = { type: string; start: number; end: number; [key: string]: unknown }
const globals = new Set(['Date', 'performance', 'setTimeout', 'fetch', 'crypto'])
function ambient(file: string, source: string, storesOnly = false) {
  const { program, errors } = parseSync(file, source)
  if (errors.length) throw Error(file + ': ' + errors[0]!.message)
  const found: string[] = []
  const scopes: string[][] = []
  const stores: string[] = []
  const allowed = new Set<Node>()
  const constructors = new Set(['atom', 'map', 'deepMap', 'computed'])
  const namespaces = new Set<string>()
  for (const statement of program.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      !['nanostores', '@nanostores/deepmap'].includes(statement.source.value)
    )
      continue
    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportNamespaceSpecifier') namespaces.add(specifier.local.name)
      if (specifier.type !== 'ImportSpecifier' || specifier.imported.type !== 'Identifier') continue
      const name = specifier.imported.name
      if (constructors.has(name)) constructors.add(specifier.local.name)
      if (name === 'deepMap' && statement.source.value === 'nanostores') stores.push('deprecated deepMap')
    }
  }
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
    if (!local && node.type === 'CallExpression') {
      const callee = node.callee as Node
      const name =
        callee.type === 'MemberExpression' && namespaces.has((callee.object as Node).name as string)
          ? (callee.property as Node).name
          : callee.name
      if (!allowed.has(node) && constructors.has(name as string)) stores.push(text)
    }
    if (!local && node.type === 'VariableDeclaration') {
      for (const variable of node.declarations as Node[]) {
        const id = variable.id as Node
        const name = source.slice(id.start, id.end).split(':')[0]
        const initial = variable.init as Node | undefined
        // The page's palette belongs to the shell. It reaches no save or state hash.
        if (file === 'packages/shell/src/theme/default.ts' && name === 'players' && initial) allowed.add(initial)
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
  return (storesOnly ? stores : found).map((item) => file.replace('packages/', '').replace('/src/', '/') + ' ' + item)
}

test('simulation imports contain no ambient reads or mutable module registries', () => {
  const files = reachable()
  for (const entry of ['create-automata/template', 'create-automata/template-3d', 'examples-3d/looks'])
    expect([...files.keys()]).toContain('packages/' + entry + '/src/main.ts')
  const found = [...files].flatMap(([file, source]) => ambient(file, source)).toSorted()
  expect(found).toEqual([])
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

test('only the shell palette creates a Nano Store at module level', () => {
  const found: string[] = []
  for (const entry of new Bun.Glob('packages/**/src/**/*.{ts,js}').scanSync('.')) {
    const file = entry.replaceAll('\\', '/')
    if (/\/(node_modules|dist|vendor)\//.test(file)) continue
    const source = readFileSync(file, 'utf8')
    if (/nanostores|\b(atom|deepMap|computed|map)\s*[<(]/.test(source)) found.push(...ambient(file, source, true))
  }
  expect(found).toEqual([])
  const template = 'packages/create-automata/template/src/game.ts'
  const planted = "import { atom as make } from 'nanostores'; export const score = make(0)"
  expect(ambient(template, planted, true)).toHaveLength(1)
  expect(ambient(template, 'const score = atom(0)', true)).toHaveLength(1)
  expect(ambient(template, 'function start() { return atom(0) }', true)).toEqual([])
  const nested = "import { deepMap as nested } from '@nanostores/deepmap'"
  expect(ambient(template, nested, true)).toEqual([])
  expect(ambient(template, nested.replace('@nanostores/deepmap', 'nanostores'), true)).toHaveLength(1)
}, 30000)
