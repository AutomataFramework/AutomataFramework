import { expect, test } from 'bun:test'
import type { GraphicsBackend3D, LightField3D } from '@automataframework/3d'
import { vintageBox3D, nativeGrid3D, vintageDefaults3D, vintageMaterial3D, vintageMaterials3D } from '../src/index.ts'
import { resources3D, mip3D } from '../src/features/geometry/resources.ts'
import { splatLod3D } from '../src/features/figure-splats/splats.ts'
import { probe3D } from '../src/features/figure-shaders/mesh.ts'
import { farToNear3D } from '../src/features/transparency/order.ts'
test('Vintage preserves aspect on a 360 short side with natural colour and bloom', () => {
  expect(nativeGrid3D(1280, 720)).toEqual({ width: 640, height: 360 })
  expect(nativeGrid3D(1280, 580, true)).toEqual({ width: 640, height: 290 })
  expect(nativeGrid3D(1281, 581, true)).toEqual({ width: 641, height: 291 })
  expect(nativeGrid3D(1280, 720, true)).toEqual({ width: 640, height: 360 })
  expect(nativeGrid3D(360, 640)).toEqual({ width: 360, height: 640 })
  expect(nativeGrid3D(1024, 768)).toEqual({ width: 480, height: 360 })
  expect(nativeGrid3D(393, 852)).toEqual({ width: 360, height: 780 })
  expect(() => nativeGrid3D(0, 1)).toThrow()
  expect(vintageDefaults3D).toMatchObject({
    palette: 'off',
    edges: false,
    hybridScreen: false,
    bloom: true,
    atmosphere: 'day',
  })
})
test('palette scaling uses the short side in portrait and landscape', () => {
  expect(nativeGrid3D(360, 640, true)).toEqual({ width: 360, height: 640 })
  expect(nativeGrid3D(786, 1400, true)).toEqual({ width: 393, height: 700 })
  expect(nativeGrid3D(1280, 578, true)).toEqual({ width: 640, height: 289 })
})
test('ten finishes and three wear levels share stable material indices', () => {
  const names = ['brick', 'plaster', 'cobble', 'wood', 'iron', 'brass', 'glass', 'slate', 'stone', 'glow']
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
  expect(near.stride).toBe(1)
  expect(dense.stride).toBe(1)
  expect(dense.scale).toBeLessThan(near.scale)
  expect(far.stride).toBe(lod.farStride)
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

test('yard and harbour posts keep each upright face inside one wood grain repeat', () => {
  for (const y of [2.5, 2.7, 5]) {
    const mesh = vintageBox3D('wood', { x: 0, y: y / 2, z: 0 }, { x: 0.24, y, z: 0.24 }, 1000)
    for (let index = 0; index < mesh.positions.length / 3; index++) {
      if (mesh.normals[3 * index + 1]) continue
      expect(mesh.uv[2 * index + 1]).toBeCloseTo(mesh.positions[3 * index + 1] ? 1.78 : 0.08)
    }
  }
})
