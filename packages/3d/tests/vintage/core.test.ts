import { splatScales3D } from '../../../../tests/lib/splat-regions.ts'
import { expect, test } from 'bun:test'
import type { LightField } from '@automataframework/3d'
import { nativeGrid, vintageDefaults, vintageMaterial, vintageMaterials } from '../../src/vintage.ts'
import { mip3D } from '../../src/draw/mips.ts'
import { splatLod3D } from '../../src/figure-draw/render/shared.ts'
import { figures3D } from '../../src/vintage/figures/splats.ts'
import { probe3D } from '../../src/vintage/figures/mesh.ts'
import { farToNear3D } from '../../src/vintage/figures/order.ts'
test('Vintage preserves aspect on a 360 short side with natural colour and bloom', () => {
  expect(nativeGrid(1280, 720)).toEqual({ width: 640, height: 360 })
  expect(nativeGrid(360, 640)).toEqual({ width: 360, height: 640 })
  expect(nativeGrid(1024, 768)).toEqual({ width: 480, height: 360 })
  expect(nativeGrid(393, 852)).toEqual({ width: 360, height: 780 })
  expect(() => nativeGrid(0, 1)).toThrow()
  expect(vintageDefaults).toMatchObject({
    edges: false,
    bloom: true,
    atmosphere: { id: 'vintage-day' },
  })
  expect(nativeGrid(1280, 580)).toEqual({ width: 794, height: 360 })
})
test('All finishes and three wear levels share stable material indices', () => {
  const names = [
    'brick',
    'plaster',
    'cobble',
    'wood',
    'iron',
    'brass',
    'glass',
    'slate',
    'stone',
    'glow',
    'concrete',
    'asphalt',
    'stucco',
    'tile',
    'steel',
    'shutter',
    'canvas',
    'fabric',
    'chrome',
    'copper',
    'rubber',
    'enamel',
  ]
  expect(Object.keys(vintageMaterials)).toEqual(names)
  for (const [id, name] of names.entries()) {
    expect(vintageMaterial(name, 'pristine')).toMatchObject({ wear: 0, id })
    expect(vintageMaterial(name)).toMatchObject({ wear: 1, id, transparent: name === 'glass' })
    expect(vintageMaterial(name, 'worn').wear).toBe(2)
  }
  expect(vintageMaterial('glow').glow).toBeGreaterThan(0)
  expect(vintageMaterial()).toEqual(vintageMaterial('stone'))
})
const origin = { x: 0, y: 0, z: 0 },
  up = { x: 0, y: 1, z: 0 }
test('probe direction, position and sun key reach the figure lighting uniforms', () => {
  const field: LightField = {
    hash: new Uint8Array(),
    sky: new Uint8Array(),
    bentNormals: new Int8Array(),
    positions3D: [origin, up],
    sunKeys: ['day', 'night'],
    coefficients: new Float32Array(108),
  }
  field.coefficients[54 + 27 + 3] = 1
  const red = (point = up, normal = up, key = 'night') => probe3D(field, point, normal, key)[0]!
  expect(red()).toBeGreaterThan(red(origin))
  expect(red()).toBeGreaterThan(red(up, { ...up, y: -1 }))
  expect(red()).toBeGreaterThan(red(up, up, 'day'))
  expect(new Set(probe3D(undefined, origin, up, 'day')).size).toBe(1)
})
test('transparent batches sort by camera depth even when the nearest is off axis', () => {
  const near = { centre: { x: 20, y: 1, z: 0 } },
    far = { centre: { x: 0, y: 4, z: 0 } }
  expect(farToNear3D([near, far], { position3D: origin, target3D: up })).toEqual([far, near])
})
test('near splats retain full density while distant splats widen and decimate', () => {
  const lod = vintageDefaults.splatLod
  const near = splatLod3D(180, 20000, lod),
    dense = splatLod3D(180, 48000, lod),
    far = splatLod3D(20, 20000, lod)
  expect(near.keepRatio).toBe(1)
  expect(dense.keepRatio).toBe(1)
  expect(dense.scale).toBeLessThan(near.scale)
  expect(far.keepRatio).toBe(1 / lod.farStride)
  const middle = splatLod3D(80, 20000, lod)
  expect(middle.keepRatio).toBeLessThan(splatLod3D(80.01, 20000, lod).keepRatio)
  expect(far.scale).toBeGreaterThan(near.scale)
})
test('odd mip levels include the last texel', () => {
  expect(
    mip3D({ width: 3, height: 1, bytes: new Uint8Array([0, 0, 0, 255, 30, 60, 90, 255, 60, 90, 120, 255]) }).bytes,
  ).toEqual(new Uint8Array([30, 50, 70, 255]))
})

test('RST-105 only baked splats use the regional footprint in Vintage', () => {
  const scales = splatScales3D(figures3D(vintageDefaults))
  expect(scales.ordered).toBe(Math.fround(1.16))
  expect(scales.live).toBe(Math.fround(1.16 / Math.sqrt(0.75)))
  expect(scales.liveTagged).toBe(scales.live)
  expect(scales.baked).toBe(scales.live)
  expect(scales.bakedTagged).toBe(Math.fround(-1 / Math.sqrt(0.75)))
})
