import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'

const root = 'packages/3d/src'
const entries = readdirSync(root, { recursive: true, withFileTypes: true })
const sources = entries
  .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
  .map((entry) => posix.relative(root, posix.join(entry.parentPath.replaceAll('\\', '/'), entry.name)))

function parse(file: string) {
  const result = parseSync(file, readFileSync(root + '/' + file, 'utf8'))
  if (result.errors.length) throw Error(file + ': ' + result.errors[0]!.message)
  return result
}

function ambientState(program: ReturnType<typeof parseSync>['program']) {
  let depth = 0
  const enter = () => {
    depth++
  }
  const leave = () => {
    depth--
  }
  const found: string[] = []
  new Visitor({
    FunctionDeclaration: enter,
    'FunctionDeclaration:exit': leave,
    FunctionExpression: enter,
    'FunctionExpression:exit': leave,
    ArrowFunctionExpression: enter,
    'ArrowFunctionExpression:exit': leave,
    VariableDeclaration(node) {
      if (!depth && node.kind === 'let') found.push('let')
    },
    NewExpression({ callee }) {
      if (depth) return
      const name = callee.type === 'MemberExpression' ? callee.property : callee
      if (name.type === 'Identifier' && ['Map', 'Set', 'WeakMap'].includes(name.name)) found.push(name.name)
    },
  }).visit(program)
  return found
}

test('rendering modules keep mutable state on owners', () => {
  const paths =
    /^(global-light|visibility|light\/spots|shaders\/spots|particles|shadows|material-draw\/passes|detail-levels|look-engine|retro|physical|painted|film|render-graph\/(stages|shadows|sky|surfaces)|sky|fog|fog-volumes|clouds|weather|environment|foliage|shaders\/surface\/wind|reflections|water|pixel-grid)\//
  const files = sources.filter((file) => paths.test(file))
  expect(files.length).toBeGreaterThan(0)
  expect(files.some((path) => path.startsWith('painted/'))).toBe(true)
  for (const folder of [
    'global-light/probes',
    'global-light/screen',
    'visibility',
    'light/spots',
    'shaders/spots',
    'particles',
    'foliage',
    'shaders/surface/wind',
  ])
    expect(
      files.some((path) => path.startsWith(folder + '/')),
      folder,
    ).toBe(true)
  for (const file of files) expect(ambientState(parse(file).program), file).toEqual([])
})

test('the state check distinguishes module initializers from local caches', () => {
  const source = 'export let x = new Map(); const a = { b: new Set() }; new WeakMap(); const local = () => new Map()'
  expect(ambientState(parseSync('test.ts', source).program)).toEqual(['let', 'Map', 'Set', 'WeakMap'])
})
