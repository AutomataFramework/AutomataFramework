import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { splatScales3D } from '../../../../tests/lib/splat-regions.ts'
import { expect, test } from 'bun:test'
import type { LightField } from '@automataframework/3d'
import { nativeGrid } from '../../src/look.ts'
import { surfaceMaterial, surfaceMaterials } from '@automataframework/3d'
import { mip3D } from '../../src/draw/load/mips.ts'
import { splatLod3D } from '../../src/figure-draw/render/shared.ts'
import { figures3D } from '../../src/retro/figures/splats.ts'
import { probe3D } from '../../src/retro/figures/mesh.ts'
import { farToNear3D } from '../../src/retro/figures/order.ts'
test('Vintage preserves aspect on a 360 short side with natural colour and bloom', () => {
  expect(nativeGrid(1280, 720)).toEqual({ width: 640, height: 360 })
  expect(nativeGrid(360, 640)).toEqual({ width: 360, height: 640 })
  expect(nativeGrid(1024, 768)).toEqual({ width: 480, height: 360 })
  expect(nativeGrid(393, 852)).toEqual({ width: 360, height: 780 })
  expect(() => nativeGrid(0, 1)).toThrow()
  expect(retroDefaults).toMatchObject({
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
  expect(Object.keys(surfaceMaterials)).toEqual(names)
  for (const [id, name] of names.entries()) {
    expect(surfaceMaterial(name, 'pristine')).toMatchObject({ wear: 0, id })
    expect(surfaceMaterial(name)).toMatchObject({ wear: 1, id })
    expect(surfaceMaterial(name, 'worn').wear).toBe(2)
  }
  expect(surfaceMaterial('glow').id).toBe(surfaceMaterials.glow)
  expect(surfaceMaterial()).toEqual(surfaceMaterial('stone'))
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
test('Vintage picks three levels by projected region size', () => {
  const lod = retroDefaults.splatLod
  expect([180, 120, 80, 28, 20].map((pixels) => splatLod3D(pixels, lod))).toEqual([0, 1, 1, 1, 2])
})
test('odd mip levels include the last texel', () => {
  expect(
    mip3D({ width: 3, height: 1, bytes: new Uint8Array([0, 0, 0, 255, 30, 60, 90, 255, 60, 90, 120, 255]) }).bytes,
  ).toEqual(new Uint8Array([30, 50, 70, 255]))
})

test('RST-105 only baked splats use the regional footprint in Vintage', () => {
  const scales = splatScales3D(figures3D(retroDefaults))
  expect(scales.ordered).toBe(1)
  expect(scales.live).toBe(Math.fround(1 / Math.sqrt(0.75)))
  expect(scales.liveTagged).toBe(scales.live)
  expect(scales.baked).toBe(scales.live)
  expect(scales.bakedTagged).toBe(Math.fround(-1 / Math.sqrt(0.75)))
})
