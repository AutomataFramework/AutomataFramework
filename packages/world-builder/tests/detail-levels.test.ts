import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { attachLevels, meshLevels } from '../../3d/src/draw/load/levels.ts'
import { readGlb } from '@automataframework/3d/scene'
import { prepareAsset, checkModels } from '../src/index.ts'
import { input } from '../src/asset-intake/prepare.ts'
import { hillside } from './detail-fixture.ts'

const options = {
  id: 'hill',
  file: 'intake/hill.glb',
  class: 'prop' as const,
  origin: 'made by hand',
  clearance: '2026-12-20 Made for this test.',
  camera: 'world',
}
function bake(levels?: number) {
  const root = mkdtempSync(join(tmpdir(), 'detail-'))
  try {
    mkdirSync(join(root, 'intake'))
    writeFileSync(join(root, options.file), hillside())
    const request = { ...options, ...(levels !== undefined && { levels }) }
    const folder = join(root, prepareAsset(root, request))
    const read = (file: string) => readFileSync(join(folder, file))
    const manifest = JSON.parse(read('manifest.json').toString())
    expect(checkModels(root)).toEqual([])
    const files = [
      'manifest.json',
      '../../content/assets/hill.meta.json',
      '../../../SOURCE.md',
      ...manifest.outputs.map((entry: { path: string }) => entry.path),
    ]
    const bytes = () => Buffer.concat(files.map(read))
    const prepared = bytes()
    if (levels) {
      const result = readGlb('hill', read('model.glb'))
      if (!result.ok) throw Error('Unreadable mesh')
      let count = result.value.meshes[0]!.indices.length
      let error = 0
      const chain = manifest.chain[0].detailLevels
      expect(chain).toHaveLength(levels)
      const base = { vertices: new Float32Array(count * 11) }
      attachLevels(result.value, [base])
      const loaded = meshLevels.get(base)!.levels
      expect(loaded).toHaveLength(levels + 1)
      for (const [index, step] of chain.entries()) {
        const indices = result.value.accessor(step.indices)
        expect(loaded[index + 1]!.geometry.vertices).toHaveLength(11 * indices.length)
        expect(loaded[index + 1]!.error).toBe(step.error)
        expect(indices.length).toBeLessThan(count)
        expect(step.error).toBeGreaterThan(error)
        count = indices.length
        error = step.error
      }
      const code =
        "import { prepareAsset } from './packages/world-builder/src/index.ts'; prepareAsset(" +
        JSON.stringify(root) +
        ',' +
        JSON.stringify(options) +
        ')'
      execFileSync('node', ['--input-type=module', '-e', code])
      expect(bytes().equals(prepared)).toBe(true)
    } else expect(manifest.chain).toBeUndefined()
    return hash('sha256', prepared)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

test('zero and omitted detail counts retain the original prepared files', () => {
  expect(bake()).toBe('bed352aa4c0c738186e3faea4c0e89d85660befac82c0500e0a12c088fceb8ac')
  expect(bake(0)).toBe(bake())
}, 30000)
test('the model command accepts only zero through three reduced levels', () => {
  expect(input.parse({ ...options, levels: '3' }).levels).toBe(3)
  for (const levels of [-1, 1.5, 4]) expect(input.safeParse({ ...options, levels }).success).toBe(false)
})
for (const count of [1, 2, 3])
  test(
    'both runtimes produce identical bytes and increasing errors with levels=' + count,
    () => {
      bake(count)
    },
    60000,
  )
