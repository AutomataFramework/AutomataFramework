import { expect, test } from 'bun:test'
import { fogVolume, resolveScene, scene3D } from '../../src/scene.ts'
import { maxBytes, rowBytes, rowFloats, packVolumes } from '../../src/fog-volumes/pack.ts'
import { passes } from '../../src/appearance/passes.ts'
import { localFog } from '../../src/fog-volumes/node.ts'
import { frame } from '../features/render-graph/frame.ts'

const mist = { shape: 'box', size3D: { x: 2, y: 4, z: 8 }, density: 2 }
const origin = { x: 0, y: 0, z: 0 }
const scene = (names: string[], shape = 'box') =>
  resolveScene(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'hall',
      objects: names.map((id) => ({
        id,
        position3D: { ...origin, x: Number(id.slice(1)) },
        components: { fogVolume3D: { ...mist, shape, priority: id === 'v2' ? 0 : 1 } },
      })),
    }),
  )

test('fogVolume3D registers strict local fog fields and tier limits', () => {
  expect(scene(['v1']).objects[0]!.components?.fogVolume3D).toEqual({ ...mist, edge: 0.25, blend: 'add', priority: 1 })
  for (const invalid of [
    { density: -1 },
    { density: 8.1 },
    { edge: 1.1 },
    { shape: 'tube' },
    { colour: [-1, 0, 0] },
    { priority: 256 },
    { extra: true },
  ])
    expect(fogVolume.safeParse({ ...mist, ...invalid }).success).toBe(false)
  for (const [i, tier] of Object.values(passes.unwrap().shape).entries()) {
    const limit = 2 << i
    expect(tier.parse({}).fogVolumes).toBe(0)
    expect(tier.parse({ fogVolumes: limit }).fogVolumes).toBe(limit)
    expect(tier.safeParse({ fogVolumes: limit + 1 }).success).toBe(false)
  }
})

test('inverse rows map half extents, sphere radius and the cone base at local -Y', () => {
  expect([rowFloats, rowBytes, maxBytes]).toEqual([20, 80, 1280])
  for (const [code, shape] of ['box', 'sphere', 'cone'].entries()) {
    const { rows } = packVolumes(scene(['v4'], shape), origin, 1, true)
    expect(Array.from(rows, (v) => v || 0)).toEqual([
      0.5,
      0,
      0,
      -2,
      0,
      code === 1 ? 0.5 : 0.25,
      0,
      0,
      0,
      0,
      code === 0 ? 0.125 : 0.5,
      0,
      0,
      0,
      0,
      2,
      code,
      0.25,
      0,
      1,
    ])
    if (shape === 'cone') expect(rows[5]! * -4).toBe(-1)
  }
})

test('packing evicts farthest first, orders by priority then ID and skips hidden objects', () => {
  const ids = Array.from({ length: 18 }, (_, i) => 'v' + i)
  const input = scene(ids)
  const full = packVolumes(input, origin, 16, true)
  expect(full.rows.byteLength).toBe(1280)
  expect(full.dropped).toEqual(['v17', 'v16'])
  expect(full.rows[3]).toBe(-1)
  expect(full.rows[63]).toBe(-5)
  expect(packVolumes(scene(ids.toReversed()), origin, 16, true).rows).toEqual(full.rows)
  input.objects[0]!.visible = false
  const analytic = packVolumes(input, origin, 16, false)
  expect(analytic.count).toBe(4)
  expect(analytic.dropped).toEqual(ids.slice(5).toReversed())
  const node = localFog(false).node(16)
  const view = frame(16, 16)
  view.draws.scene = input
  Object.assign(view.camera.position3D, origin)
  node.update!(view)
  expect(node.droppedVolumes!()).toEqual(analytic.dropped)
  delete view.draws.scene
  node.update!(view)
  expect(node.droppedVolumes!()).toEqual([])
})
