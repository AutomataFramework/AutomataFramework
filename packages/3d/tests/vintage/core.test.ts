import { splatScales3D } from '../../../../tests/lib/splat-regions.ts'
import { expect, test } from 'bun:test'
import type { GraphicsBackend3D, LightField3D } from '@automataframework/3d'
import {
  vintageBox3D,
  nativeGrid3D,
  vintageDefaults3D,
  vintageMaterial3D,
  vintageMaterials3D,
} from '../../src/vintage.ts'
import { resources3D, mip3D } from '../../src/vintage/materials/resources.ts'
import { splatLod3D } from '../../src/figure-draw/render/shared.ts'
import { figures3D } from '../../src/vintage/figures/splats.ts'
import { probe3D } from '../../src/vintage/figures/mesh.ts'
import { farToNear3D } from '../../src/vintage/figures/order.ts'
test('Vintage preserves aspect on a 360 short side with natural colour and bloom', () => {
  expect(nativeGrid3D(1280, 720)).toEqual({ width: 640, height: 360 })
  expect(nativeGrid3D(360, 640)).toEqual({ width: 360, height: 640 })
  expect(nativeGrid3D(1024, 768)).toEqual({ width: 480, height: 360 })
  expect(nativeGrid3D(393, 852)).toEqual({ width: 360, height: 780 })
  expect(() => nativeGrid3D(0, 1)).toThrow()
  expect(vintageDefaults3D).toMatchObject({
    edges: false,
    hybridScreen: false,
    bloom: true,
    atmosphere: { id: 'vintage-day' },
  })
  expect(nativeGrid3D(1280, 580)).toEqual({ width: 794, height: 360 })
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
  expect(Object.keys(vintageMaterials3D)).toEqual(names)
  for (const [id, name] of names.entries()) {
    expect(vintageMaterial3D(name, 'pristine')).toMatchObject({ wear: 0, id })
    expect(vintageMaterial3D(name)).toMatchObject({ wear: 1, id, transparent: name === 'glass' })
    expect(vintageMaterial3D(name, 'worn').wear).toBe(2)
  }
  expect(vintageMaterial3D('glow').glow).toBeGreaterThan(0)
  expect(vintageMaterial3D()).toEqual(vintageMaterial3D('stone'))
})
const origin = { x: 0, y: 0, z: 0 },
  up = { x: 0, y: 1, z: 0 }
test('probe direction, position and sun key reach the figure lighting uniforms', () => {
  const field: LightField3D = {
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
  const lod = vintageDefaults3D.splatLod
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
test('odd mip levels include the last texel and release accounting balances exactly once', () => {
  expect(
    mip3D({ width: 3, height: 1, bytes: new Uint8Array([0, 0, 0, 255, 30, 60, 90, 255, 60, 90, 120, 255]) }).bytes,
  ).toEqual(new Uint8Array([30, 50, 70, 255]))
  const changes: number[] = []
  const resources = resources3D({
    account(bytes: number) {
      changes.push(bytes)
    },
  } as GraphicsBackend3D)
  resources.keep('vertices', 192, () => {})
  resources.keep('image', 64, () => {})
  resources.close()
  resources.close()
  expect(changes).toEqual([192, 64, -64, -192])
})

test('lantern fixtures expose six outward faces at the light position', () => {
  const mesh = vintageBox3D('glow', { x: 3, y: 2, z: 1 }, { x: 0.25, y: 0.5, z: 0.25 }, 1024)
  expect(mesh.material).toBe('glow')
  expect(mesh.owner).toBe(1024)
  expect(mesh.positions.length).toBe(108)
  const centre = [3, 2, 1]
  for (const [i, normal] of mesh.normals.entries()) {
    const axis = i % 3
    const offset = mesh.positions[i]! - centre[axis]!
    expect(Math.abs(offset)).toBe(axis === 1 ? 0.25 : 0.125)
    if (normal) expect(Math.sign(offset)).toBe(normal)
  }
})

test('yard and harbour posts preserve metres along every upright face', () => {
  for (const y of [2.5, 2.7, 5]) {
    const mesh = vintageBox3D('wood', { x: 0, y: y / 2, z: 0 }, { x: 0.24, y, z: 0.24 }, 1000)
    for (let index = 0; index < mesh.positions.length / 3; index++) {
      if (mesh.normals[3 * index + 1]) continue
      expect(mesh.uv[2 * index + 1]).toBeCloseTo(mesh.positions[3 * index + 1]!)
    }
  }
})

test('wood grain follows the longest side of each plank face without stretching', () => {
  for (const size of [
    { x: 1.2, y: 0.1, z: 1.05 },
    { x: 0.08, y: 0.1, z: 0.8 },
  ]) {
    const mesh = vintageBox3D('wood', { x: 0, y: 0, z: 0 }, size, 1)
    for (let start = 0; start < 36; start += 6) {
      const normal = mesh.normals.subarray(start * 3, start * 3 + 3)
      const sides = [size.x, size.y, size.z].filter((_, axis) => !normal[axis])
      const face = mesh.uv.subarray(start * 2, start * 2 + 12)
      expect(Math.max(...face.filter((_, i) => i % 2 === 0))).toBeCloseTo(Math.min(...sides))
      expect(Math.max(...face.filter((_, i) => i % 2 === 1))).toBeCloseTo(Math.max(...sides))
      const tangent = mesh.tangents.subarray(start * 3, start * 3 + 3)
      expect([size.x, size.y, size.z][tangent.findIndex((v) => v !== 0)]).toBe(Math.min(...sides))
    }
  }
})

test('RST-105 only baked splats use the regional footprint in Vintage', () => {
  const scales = splatScales3D(figures3D(vintageDefaults3D))
  expect(scales.live).toBeCloseTo(1.16)
  expect(scales.liveTagged).toBe(scales.live)
  expect(scales.baked).toBe(scales.live)
  expect(scales.bakedTagged).toBe(-1)
})
