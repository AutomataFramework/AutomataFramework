import { probeBinding3D } from '../../src/look-engine/baked-light/field.ts'
import { probeRows } from '../../src/shaders/physical/figures/layout.ts'
import { expect, test } from 'bun:test'
import { fogGrid, gridSize } from '../../src/fog/grid/grid.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { passNotes3D } from '../../src/look/notes.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { makeTexture } from '../../../core/src/render/pictures/textures.ts'
import type { RenderOwner, GpuTexture } from '@automataframework/core/render'
import { reference } from './fog-reference.ts'
import { NodeMaterial } from 'three/webgpu'
import { physicalAssets, physicalStages } from '../../src/look-engine/physical/nodes.ts'
import { defaultSplatLod } from '../../src/figure-draw/render/shared.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { frame } from '../features/render-graph/frame.ts'

test('temporal LDR draws bind the previous joint pose for a moving figure', () => {
  const view = frame(32, 32)
  const owner = {
    globalUniforms: { declare() {}, set() {} },
    gpu: { api: 'webgl2', limits: { maxTextureSize: 16384 } },
    renderer: { domElement: view },
    texture: () => ({ write() {}, destroy() {} }),
    programs: { program: () => ({ material: new NodeMaterial(), inputs: [] }) },
    targets: { width: 32, height: 32, add() {}, get: () => ({}), previous: () => ({}) },
  } as unknown as RenderOwner
  const passes = { ...qualityPresets.low, hdr: false, antiAliasing: 'temporal', shadowCascades: 0 } as const
  const settings = { splatLod: defaultSplatLod }
  const assets = physicalAssets(owner, passes, settings, null)
  const nodes = physicalStages(owner, passes, settings, null, false, assets)
  const { bind } = assets.cache
  const poses: number[][] = []
  assets.cache.bind = (command) => {
    const surface = bind(command)
    const { boneRows, priorRows } = surface.inputs
    poses.push([(boneRows as Float32Array)[3]!, (priorRows as Float32Array)[3]!])
    return surface
  }
  const geometry = { vertices: new Float32Array(3 * 11) }
  for (const x of [1, 2, 4]) {
    const joints = new Float32Array([1, 0, 0, x, 0, 1, 0, 0, 0, 0, 1, 0])
    view.draws.solid.draws = [{ geometry, joints, uniforms: new Float32Array(batchFloats) }]
    for (const node of nodes) node.update?.(view)
  }
  for (const node of nodes) node.destroy?.()
  assets.cache.destroy()
  expect(poses).toEqual([
    [1, 1],
    [2, 1],
    [4, 2],
  ])
})

test('medium halves each froxel dimension and slices grow exponentially to reach', () => {
  expect(gridSize('medium')).toEqual({ width: 80, height: 45, depth: 32 })
  for (const tier of ['high', 'ultra'] as const) expect(gridSize(tier)).toEqual({ width: 160, height: 90, depth: 64 })
  const slices = Array.from({ length: 33 }, (_, index) => reference(index / 32, 0)[1])
  expect(slices[0]).toBe(0)
  expect(slices.at(-1)).toBe(160)
  for (const [index, depth] of slices.slice(1).entries())
    expect((depth + 1) / (slices[index]! + 1)).toBeCloseTo(161 ** (1 / 32), 10)
})
test('the analytic horizontal limit is continuous and responds to height', () => {
  const [flat] = reference(0, 0)
  expect(flat).toBeCloseTo(Math.exp(-0.8 * Math.exp(-1.2)), 10)
  for (const ray of [-1e-8, 1e-8]) expect(reference(ray, 0)[0]).toBeCloseTo(flat, 7)
  expect(reference(0, 1)[0]).toBeLessThan(flat)
  expect(reference(-0.5, 0)[0]).toBeLessThan(flat)
  expect(reference(0.5, 0)[0]).toBeGreaterThan(flat)
})
test('Retro reads the selected fog model and volumetric pass', () => {
  const passes = { ...qualityPresets.medium, volumetricFog: 'froxel' } as const
  const notes = passNotes3D(lookPresets.vintage, passes)
  expect(notes.omitted.volumetricFog).toBeUndefined()
  expect(notes.unread).not.toContain('volumetricFog')
  expect(passNotes3D(lookPresets.vintage, qualityPresets.medium).omitted.volumetricFog).toBeUndefined()
})
test('a fixed grid releases every tracked half-float volume when its graph ends', () => {
  const held = new Set<GpuTexture>()
  const texture: RenderOwner['texture'] = (name, description) => {
    const result = makeTexture(name, description, (value) => held.delete(value))
    held.add(result)
    return result
  }
  const grid = fogGrid({ texture } as RenderOwner, 'medium', false)
  expect(held.size).toBe(4)
  for (const picture of held) {
    expect(picture.texture.image).toMatchObject(gridSize('medium'))
    expect(picture.bytes).toBe(80 * 45 * 32 * 8)
  }
  grid.destroy()
  expect(held.size).toBe(0)
})

test('the nearest eight probes keep ties in field order and update as the eye moves', () => {
  const positions3D = Array.from({ length: 9 }, (_, index) => ({ x: index < 8 ? -1 : 1, y: 0, z: 0 }))
  const coefficients = new Float32Array(9 * 2 * 12)
  for (let index = 0; index < 9; index++) coefficients[index * 24 + 12] = index + 1
  const sample = probeBinding3D({
    positions3D,
    coefficients,
    sunKeys: ['night', 'day'],
    hash: new Uint8Array(),
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
  })
  const rows = new Float32Array(128)
  function red(x: number) {
    sample({ x, y: 0, z: 0 }, rows)
    return rows[probeRows.constant.x]
  }
  expect(red(0)).toBe(4.5)
  expect(red(1)).toBeCloseTo(9)
  expect(red(0)).toBe(4.5)
})
