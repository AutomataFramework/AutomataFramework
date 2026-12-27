import { expect, expectTypeOf, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'
import type { DeepReadonly, ResourceUID, Trait } from '@automataframework/core'
import { publishable } from '../scripts/publish-preview.ts'

// Existing declaration leaks. Exact counts make a cleanup remove its allowance in the same change.
const allowed = {
  'packages/2d/dist/renderer/cards.d.ts': 1,
  'packages/3d/dist/shaders/modern/figures/figure.d.ts': 6,
  'packages/3d/dist/shaders/modern/lighting/light.d.ts': 6,
  'packages/3d/dist/shaders/modern/shadow/filter.d.ts': 6,
  'packages/3d/dist/shaders/vintage/figures/figure.d.ts': 2,
  'packages/3d/dist/shaders/vintage/light/inputs.d.ts': 2,
  'packages/art/dist/pixels/core.d.ts': 4,
  'packages/art/dist/pixels/unfake/cvfree.d.ts': 23,
  'packages/art/dist/pixels/unfake/edge-detect.d.ts': 3,
  'packages/art/dist/pixels/unfake/pixel.d.ts': 4,
  'packages/art/dist/pixels/unfake/utils.d.ts': 8,
  'packages/core/dist/audio-tracks/director.d.ts': 1,
  'packages/shell/dist/loading/show.d.ts': 3,
  'packages/shell/dist/stage/prepare.d.ts': 3,
}

function explicitAny(file: string) {
  const source = readFileSync(file, 'utf8')
  const { program, errors } = parseSync(file, source)
  expect(errors, file).toEqual([])
  let count = 0
  new Visitor({
    TSAnyKeyword() {
      count++
    },
  }).visit(program)
  return count
}

function buildMissingDeclarations() {
  const missing = publishable('.').filter(({ dir }) => {
    const dist = join(dir, 'dist')
    const files = existsSync(dist) ? globSync('**/*.d.ts', { cwd: dist }) : []
    return files.length === 0
  })
  if (!missing.length) return

  const filters = missing.flatMap(({ manifest }) => ['--filter', `${manifest.name}...`])
  const args = ['--recursive', '--if-present', ...filters, 'build']
  if (process.platform === 'win32') execFileSync('cmd.exe', ['/d', '/c', 'pnpm', ...args], { stdio: 'inherit' })
  else execFileSync('pnpm', args, { stdio: 'inherit' })
}

test('public declarations keep only the recorded uses of any', () => {
  buildMissingDeclarations()
  const found: Record<string, number> = {}
  for (const { dir } of publishable('.')) {
    const files = globSync('**/*.d.ts', { cwd: join(dir, 'dist') })
    expect(files.length, dir).toBeGreaterThan(0)
    for (const file of files) {
      const path = join(dir, 'dist', file)
      const count = explicitAny(path)
      if (count) found[path.replaceAll('\\', '/')] = count
    }
  }
  expect(found).toEqual(allowed)
}, 120_000)

test('a trait without explicit fields still has a typed schema', () => {
  expectTypeOf<Trait['schema']>().not.toBeAny()
})

test('a read-only resource UID keeps its string type and brand', () => {
  expectTypeOf<DeepReadonly<ResourceUID>>().toExtend<string>()
  expectTypeOf<DeepReadonly<ResourceUID>>().toExtend<ResourceUID>()
})
