import { probeBinding3D } from '../../src/modern/baked-light/field.ts'
import { probeRows } from '../../src/shaders/modern/figures/layout.ts'
import { expect, test } from 'bun:test'
import { fogGrid, gridSize } from '../../src/fog/grid.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { passNotes3D } from '../../src/look/notes.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { makeTexture } from '../../../core/src/render/pictures/textures.ts'
import type { RenderOwner, GpuTexture } from '@automataframework/core/render'
import { reference } from './fog-reference.ts'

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
test('Vintage omits requested volumetric fog and keeps its own fog', () => {
  const passes = { ...qualityPresets.medium, volumetricFog: 'froxel' } as const
  expect(passNotes3D(lookPresets.vintage, passes).omitted.volumetricFog?.node).toBe('volumetricFog')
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
