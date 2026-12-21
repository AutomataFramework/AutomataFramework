import { quayCrate } from '../../../scripts/quay-crate.ts'
import { test, expect, afterEach } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readGlb3D, readSkin3D } from '@automataframework/3d/scene'
import { readRgba3D } from '@automataframework/3d/bake'
import { prepareAsset3D, checkModels3D } from '../src/index.ts'
import { intakeModel } from './asset-model.ts'
import { prepareModel } from '../src/features/asset-read/read.ts'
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
  const folder = join(cwd, prepareAsset3D(cwd, options))
  const file = join(folder, 'model.glb')
  const bytes = readFileSync(file)
  expect(bytes.includes('discard')).toBe(false)
  const result = readGlb3D('crate', bytes)
  if (!result.ok) throw Error('Unreadable model')
  const mesh = result.value.meshes[0]!
  expect(mesh.positions).toEqual([-0.5, 0, 1, 0.5, 0, 1, -0.5, 0, -1, -0.5, 3, 1])
  expect(readRgba3D(mesh.material.texture!.bytes).width).toBe(1024)
  const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
  expect(manifest.collision.kind).toBe('hulls')
  expect(manifest.collision.volume).toBeCloseTo(1)
  expect(manifest.collision.hulls[0]).toHaveLength(4)
  prepareAsset3D(cwd, options)
  expect(readFileSync(file).equals(bytes)).toBe(true)
  expect(checkModels3D(cwd)).toEqual([])
})
test('RST-27 and RST-83 check cameras, hashes, local intake and clearance', () => {
  const { cwd, options } = setup()
  for (const changes of [{ class: 'structure' }, { scale: 4 }])
    expect(() => prepareAsset3D(cwd, { ...options, ...changes })).toThrow('--camera')
  const settings = { ...options, class: 'structure' as const, camera: 'world', height: 2 }
  const folder = join(cwd, prepareAsset3D(cwd, settings))
  const file = join(folder, 'manifest.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  expect(manifest.size[1]).toBe(2)
  expect(checkModels3D(cwd)).toEqual([])
  for (const field of ['clearance', 'camera', 'collision', 'optionsHash']) {
    writeFileSync(file, JSON.stringify({ ...manifest, [field]: undefined }))
    expect(checkModels3D(cwd)).toHaveLength(1)
  }
  writeFileSync(file, JSON.stringify(manifest))
  writeFileSync(join(cwd, options.file), 'changed')
  expect(checkModels3D(cwd)).toHaveLength(1)
  rmSync(join(cwd, options.file))
  expect(checkModels3D(cwd)).toEqual([])
  writeFileSync(join(folder, 'extra'), '')
  expect(checkModels3D(cwd)).toHaveLength(1)
  rmSync(join(folder, 'extra'))
  writeFileSync(join(folder, 'model.glb'), 'changed')
  expect(checkModels3D(cwd)).toHaveLength(1)
})
test('RST-32 the fitted box contains all corners of the prepared crate', () => {
  const { cwd, options } = setup()
  writeFileSync(join(cwd, options.file), quayCrate())
  const folder = join(cwd, prepareAsset3D(cwd, { ...options, units: 'm', up: 'y', longest: 1.2 }))
  const { collision } = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'))
  expect(collision.kind).toBe('box')
  expect(collision.volume).toBeCloseTo(1.2 * 1.05)
  const model = readGlb3D('crate', readFileSync(join(folder, 'model.glb')))
  if (!model.ok) throw Error()
  for (const { positions } of model.value.meshes)
    expect(positions.every((v, i) => Math.abs(v - collision.center[i % 3]) <= collision.size[i % 3] / 2)).toBe(true)
})
test('figure preparation preserves a readable skin', () => {
  const source = readFileSync(join(import.meta.dirname, '../../base-3d/models/automata-boy.glb'))
  const result = readGlb3D('figure', prepareModel(source, { class: 'figure', height: 2 }))
  expect(result.ok && readSkin3D(result.value, 'figure').ok).toBe(true)
})
