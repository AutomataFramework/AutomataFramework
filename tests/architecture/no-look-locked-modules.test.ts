import { expect, expectTypeOf, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'
import modules from '../../packages/3d/modules.json' with { type: 'json' }

import type { ModernLookOptions, ModernSettings, ModernTier } from '../../packages/3d/src/modern.ts'
import type { VintageSettings } from '../../packages/3d/src/vintage.ts'
import type { PhysicalLookOptions } from '../../packages/3d/src/look-engine/physical/look.ts'
import type { PhysicalSettings } from '../../packages/3d/src/physical/materials/settings.ts'
import type { RetroSettings } from '../../packages/3d/src/look-engine/grid/settings.ts'
import type { FilmTier } from '../../packages/3d/src/film/outline/graph.ts'

const root = 'packages/3d/src'
const entries = readdirSync(root, { recursive: true, withFileTypes: true })
const sources = entries
  .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
  .map((entry) => posix.relative(root, posix.join(entry.parentPath.replaceAll('\\', '/'), entry.name)))

test('temporary public declarations match the rendering types', () => {
  expectTypeOf<ModernLookOptions>().toEqualTypeOf<PhysicalLookOptions>()
  expectTypeOf<ModernSettings>().toEqualTypeOf<PhysicalSettings>()
  expectTypeOf<ModernTier>().toEqualTypeOf<FilmTier>()
  expectTypeOf<VintageSettings>().toEqualTypeOf<RetroSettings>()
})

test('3D module paths, source files and folders are independent of look names', () => {
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  const files = sources.filter((file) => file !== 'vintage.ts' && file !== 'modern.ts')
  expect([...modules, ...folders, ...files].filter((name) => /vintage|modern/i.test(name))).toEqual([])
})

// U1e removes the two public entries and moves the pixel presets.
const temporary: Record<string, string[]> = {
  'vintage.ts': [
    'VintageControls',
    'VintageSettings',
    'vintageLook',
    'vintageDefaults',
    'vintageMaterial',
    'vintageMaterials',
    'vintageLowPixel',
    'vintageHighPixel',
  ],
  'modern.ts': [
    'ModernControls',
    'ModernLookOptions',
    'ModernSettings',
    'ModernTier',
    'modernLook',
    'modernMaterial',
    'modernTier',
    'modernTiers',
  ],
  'pixel-grid/presets.ts': ['vintageLowPixel', 'vintageHighPixel'],
}

function parse(file: string) {
  const result = parseSync(file, readFileSync(root + '/' + file, 'utf8'))
  if (result.errors.length) throw Error(file + ': ' + result.errors[0]!.message)
  return result
}

test('only the temporary public API exports look-prefixed names', () => {
  const found: string[] = []
  for (const file of sources)
    for (const statement of parse(file).module.staticExports)
      for (const { exportName, importName, moduleRequest } of statement.entries) {
        const name = exportName.name
        if (name && /^(vintage|modern)/i.test(name) && !temporary[file]?.includes(name)) found.push(file + ': ' + name)
        if (importName.kind === 'AllButDefault' && moduleRequest) {
          const target = posix.join(posix.dirname(file), moduleRequest.value)
          if (temporary[target]) found.push(file + ': * from ' + target)
        }
      }
  expect(found).toEqual([])
})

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
  const paths = /^(look-engine|retro|physical|painted|film|render-graph\/stages|sky|fog|clouds|water|pixel-grid)\//
  const files = sources.filter((file) => paths.test(file))
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) expect(ambientState(parse(file).program), file).toEqual([])
})

test('the state check distinguishes module initializers from local caches', () => {
  const source = 'export let x = new Map(); const a = { b: new Set() }; new WeakMap(); const local = () => new Map()'
  expect(ambientState(parseSync('test.ts', source).program)).toEqual(['let', 'Map', 'Set', 'WeakMap'])
})
