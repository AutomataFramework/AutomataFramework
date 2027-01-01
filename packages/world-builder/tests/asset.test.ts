import { automataBase } from '../../base-figures/src/index.ts'
import { execFileSync } from 'node:child_process'
import { quayCrate } from '../../../scripts/quay-crate.ts'
import { test, expect, afterEach } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readGlb, readSkin } from '@automataframework/3d/scene'
import { readRgba } from '@automataframework/3d/bake'
import { prepareAsset, checkModels } from '../src/index.ts'
import { bendyFull87, checked } from '../../3d/tests/lib/figure-fixture.ts'
import { glb } from '../../3d/tests/lib/glb.ts'
import { intakeModel } from './asset-model.ts'
import { prepareModel } from '../src/asset-shape/read.ts'
const roots: string[] = []
afterEach(() => {
  for (const cwd of roots.splice(0)) rmSync(cwd, { recursive: true, force: true })
})
function setup(side = 32) {
  const cwd = mkdtempSync(join(tmpdir(), 'models-'))
  roots.push(cwd)
  mkdirSync(join(cwd, 'intake'))
  const options = {
    file: 'intake/test.glb',
    id: 'crate',
    class: 'prop' as const,
    origin: 'made by hand',
    clearance: '2026-12-20 I may ship this commercially.',
    up: 'z',
    units: 'cm',
  }
  writeFileSync(join(cwd, options.file), intakeModel(side))
  return { cwd, options }
}
test('RST-31 and RST-75 rebuild only used data in metres with a clean embedded PNG', () => {
  const { cwd, options } = setup(4096)
  const folder = join(cwd, prepareAsset(cwd, options))
  const file = join(folder, 'model.glb')
  const bytes = readFileSync(file)
  expect(bytes.includes('discard')).toBe(false)
  const result = readGlb('crate', bytes)
  if (!result.ok) throw Error('Unreadable model')
  const mesh = result.value.meshes[0]!
  expect(mesh.positions).toEqual([-0.5, 0, 1, 0.5, 0, 1, -0.5, 0, -1, -0.5, 3, 1])
  expect(readRgba(mesh.material.texture!.bytes).width).toBe(1024)
  const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
  expect(manifest.collision.kind).toBe('hulls')
  expect(manifest.collision.volume).toBeCloseTo(1)
  expect(manifest.collision.hulls[0]).toHaveLength(4)
  prepareAsset(cwd, options)
  expect(readFileSync(file).equals(bytes)).toBe(true)
  expect(checkModels(cwd)).toEqual([])
}, 30000)
test('RST-27 and RST-83 check cameras, hashes, local intake and clearance', () => {
  const { cwd, options } = setup()
  for (const changes of [{ class: 'structure' }, { scale: 4 }])
    expect(() => prepareAsset(cwd, { ...options, ...changes })).toThrow('--camera')
  const settings = { ...options, class: 'structure' as const, camera: 'world', height: 2 }
  const folder = join(cwd, prepareAsset(cwd, settings))
  const file = join(folder, 'manifest.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  expect(manifest.size[1]).toBe(2)
  expect(checkModels(cwd)).toEqual([])
  for (const field of ['clearance', 'camera', 'collision', 'optionsHash']) {
    writeFileSync(file, JSON.stringify({ ...manifest, [field]: undefined }))
    expect(checkModels(cwd)).toHaveLength(1)
  }
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(cwd, options.file), 'changed')
  expect(checkModels(cwd)).toHaveLength(1)
  rmSync(join(cwd, options.file))
  expect(checkModels(cwd)).toEqual([])
  writeFileSync(join(folder, 'extra'), '')
  expect(checkModels(cwd)).toHaveLength(1)
  rmSync(join(folder, 'extra'))
  writeFileSync(join(folder, 'model.glb'), 'changed')
  expect(checkModels(cwd)).toHaveLength(1)
}, 30000)
test('RST-32 the fitted box contains all corners of the prepared crate', () => {
  const { cwd, options } = setup()
  writeFileSync(join(cwd, options.file), quayCrate())
  const folder = join(cwd, prepareAsset(cwd, { ...options, units: 'm', up: 'y', longest: 1.2 }))
  const { collision } = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
  expect(collision.kind).toBe('box')
  expect(collision.volume).toBeCloseTo(1.2 * 1.05)
  const model = readGlb('crate', readFileSync(join(folder, 'model.glb')))
  if (!model.ok) throw Error()
  for (const { positions } of model.value.meshes)
    expect(positions.every((v, i) => Math.abs(v - collision.center[i % 3]) <= collision.size[i % 3] / 2)).toBe(true)
}, 30000)
test('RST-102 figure preparation keeps every joint of the 87-joint fixture', () => {
  const bytes = prepareModel(glb(bendyFull87()), { class: 'figure', height: 2 })
  const skin = checked(readSkin(checked(readGlb('figure', bytes)), 'figure'))
  expect(skin.joints).toHaveLength(87)
})

test('figure preparation preserves a readable skin', () => {
  const source = readFileSync(join(import.meta.dirname, '../../base-figures/' + automataBase[0].asset.path))
  const result = readGlb('figure', prepareModel(source, { class: 'figure', height: 2 }))
  expect(result.ok && readSkin(result.value, 'figure').ok).toBe(true)
}, 30000)

test('RST-94 changing the class or geometry updates the impostor', () => {
  const { cwd, options } = setup()
  function prepare(kind: 'prop' | 'prop-small') {
    const folder = prepareAsset(cwd, { ...options, id: kind, class: kind, height: 1 })
    return JSON.parse(readFileSync(join(cwd, folder, 'manifest.json'), 'utf8')).impostor
  }
  expect(prepare('prop').side).toBe(128)
  const small = prepare('prop-small')
  expect(small.side).toBe(64)
  writeFileSync(join(cwd, options.file), glb())
  expect(prepare('prop-small').span).not.toBe(small.span)
})

test('RST-94 every atlas cell contains a cutout and depth, and both levels reproduce', () => {
  const { cwd, options } = setup()
  writeFileSync(join(cwd, options.file), quayCrate())
  const settings = { ...options, units: 'm', up: 'y' }
  const folder = join(cwd, prepareAsset(cwd, settings))
  const read = (path: string) => readFileSync(join(folder, path))
  const records = ['lod0.glb', 'lod1.glb', 'colour.png', 'normal-depth.png'].map(read)
  expect(records[0]!.equals(records[1]!)).toBe(false)
  for (const data of records.slice(2)) {
    const { width, height, pixels } = readRgba(data)
    expect([width, height]).toEqual([512, 512])
    if (data === records[2]) {
      const coverage = new Set<number>()
      for (let i = 3; i < pixels.length; i += 4) coverage.add(pixels[i]!)
      expect(coverage).toEqual(new Set([0, 64, 128, 191, 255]))
    }
    for (let i = 0; i < 16; i++) {
      const start = 128 * (i % 4) + 512 * 128 * Math.floor(i / 4)
      expect(pixels[start * 4 + 3]).toBe(0)
      expect(pixels[(start + 64 * 513) * 4 + 3]).toBeGreaterThan(0)
    }
  }
  const code = `import {sourceHook} from './scripts/source-3d.ts'
  await sourceHook()
  const {prepareAsset}=await import('./packages/world-builder/src/index.ts')
  prepareAsset(${JSON.stringify(cwd)},${JSON.stringify(settings)})`
  execFileSync('node', ['--input-type=module', '-e', code])
  expect(
    ['lod0.glb', 'lod1.glb', 'colour.png', 'normal-depth.png'].map(read).every((data, i) => data.equals(records[i]!)),
  ).toBe(true)
  writeFileSync(join(folder, 'colour.png'), records[3]!)
  expect(checkModels(cwd)).toHaveLength(1)
}, 30000)

test('RST-32 a named plan counts repeated instances per sector and rejects missing sectors', async () => {
  const { cwd, options } = setup()
  prepareAsset(cwd, options)
  const plan = JSON.parse(readFileSync(join(import.meta.dirname, '../../../docs/examples/sectors3D.json'), 'utf8'))
  const entry = { kind: 'sectors3D', id: 'yard', path: 'yard.json' }
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content: [entry] }))
  plan.assets = ['first', 'second'].map((id) => ({ id, asset: 'crate', sector: 'yard', position2D: [1, 1] }))
  const path = join(cwd, 'public/yard.json')
  writeFileSync(path, JSON.stringify(plan))
  const { assetReport } = await import('../src/asset-intake/reports.ts')
  const command = assetReport('budget')
  const io = { cwd, say() {} }
  const result = await command.run({ plan: 'yard' }, io)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const rows = JSON.parse(result.value[0]!)
  expect(rows).toHaveLength(8)
  expect(rows[0]).toMatchObject({
    sector: 'yard/yard',
    tier: 'low',
    triangles: 8,
    textureBytes: 2 * 512 * 512 * 4 + 32 * 32 * 4,
  })
  expect(rows[4]).toMatchObject({ sector: 'yard/hall', triangles: 0, textureBytes: 0 })
  plan.assets.push({ id: 'third', asset: 'crate', sector: 'hall', position2D: [1, 1] })
  writeFileSync(path, JSON.stringify(plan))
  const both = await command.run({ plan: 'yard' }, io)
  if (!both.ok) throw Error(both.problems[0]!.message)
  expect(JSON.parse(both.value[0]!)[4]).toMatchObject({
    sector: 'yard/hall',
    triangles: 4,
    textureBytes: rows[0].textureBytes,
  })
  const second = { ...entry, id: 'quay', path: 'quay.json' }
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content: [entry, second] }))
  writeFileSync(join(cwd, 'public/quay.json'), JSON.stringify({ ...plan, id: 'quay' }))
  const all = await command.run({}, io)
  if (!all.ok) throw Error(all.problems[0]!.message)
  const sectors = JSON.parse(all.value[0]!)
  expect(sectors).toHaveLength(16)
  expect(sectors[8]).toEqual({ ...rows[0], sector: 'quay/yard' })
  expect(sectors[12]).toMatchObject({ sector: 'quay/hall', triangles: 4 })
  plan.assets[0].sector = 'missing'
  writeFileSync(path, JSON.stringify(plan))
  expect((await command.run({ plan: 'yard' }, io)).ok).toBe(false)
}, 30000)

test('prepared models still accept ledger-pinned impostors encoded before adaptive filtering', () => {
  for (const name of ['camera', 'orbit', 'physics'])
    expect(checkModels(join(import.meta.dir, '../../examples-3d', name)), name).toEqual([])
}, 30000)
