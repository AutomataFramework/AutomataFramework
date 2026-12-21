import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross3D, dot3D, subtract3D, type Vector3D } from '@automataframework/core'
import { appearance3D, buildHair3D, shapeBody3D } from '../src/author.ts'
import { hairline3D, scalp3D } from '../src/features/scalp/scalp.ts'
import { hairTone3D, scalpBand } from '../src/features/hair-texture/texture.ts'
import { intersections } from './intersections.ts'
import { matrices, poses } from './poses.ts'

type Mesh = { positions: ArrayLike<number>; indices: ArrayLike<number> }
const vertex = ({ positions }: Mesh, i: number) => ({
  x: positions[3 * i]!,
  y: positions[3 * i + 1]!,
  z: positions[3 * i + 2]!,
})
/** Depths of a mesh along parallel sightlines, by the nearest surface to the viewer. */
function view(mesh: Mesh, right: Vector3D, forward: Vector3D, step: number, keep: (point: Vector3D) => boolean) {
  const depths = new Map<string, number>()
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const corners = [0, 1, 2].map((k) => vertex(mesh, mesh.indices[i + k]!))
    if (!corners.every(keep)) continue
    const [a, b, c] = corners.map((point) => ({ x: dot3D(point, right), y: point.y, z: dot3D(point, forward) })) as [
      Vector3D,
      Vector3D,
      Vector3D,
    ]
    const normal = cross3D(subtract3D(b, a), subtract3D(c, a))
    if (!normal.z) continue
    const [xs, ys] = [[a.x, b.x, c.x] as const, [a.y, b.y, c.y] as const]
    for (let x = Math.ceil(Math.min(...xs) / step); x * step <= Math.max(...xs); x++)
      for (let y = Math.ceil(Math.min(...ys) / step); y * step <= Math.max(...ys); y++) {
        const point = { x: x * step, y: y * step }
        const side = (from: Vector3D, to: Vector3D) =>
          ((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)) * Math.sign(normal.z)
        if (side(a, b) < 0 || side(b, c) < 0 || side(c, a) < 0) continue
        const z = a.z - (normal.x * (point.x - a.x) + normal.y * (point.y - a.y)) / normal.z
        const key = x + ',' + y
        depths.set(key, Math.max(depths.get(key) ?? -Infinity, z))
      }
  }
  return depths
}

for (const id of ['keeper', 'watchman']) {
  const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
  const recipe = appearance3D(JSON.parse(readFileSync(path, 'utf8')))
  const body = shapeBody3D(recipe.base, recipe.body)
  const hair = buildHair3D(body, recipe.hair)
  const scalp = scalp3D(body)
  test('RST-143 ' + id + ' hair leaves no bare scalp from any side', () => {
    for (const degrees of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const angle = (degrees * Math.PI) / 180
      const forward = { x: Math.sin(angle), y: 0, z: Math.cos(angle) },
        right = { x: Math.cos(angle), y: 0, z: -Math.sin(angle) }
      const step = 0.002
      const above = ({ y }: Vector3D) => y > scalp.center.y - scalp.radius
      const skin = view(body, right, forward, step, above),
        cover = view(hair, right, forward, step, above)
      const bare: string[] = []
      let scalpPixels = 0
      for (const [key, depth] of skin) {
        const [x, y] = key.split(',').map((value) => Number(value) * step) as [number, number]
        const point = subtract3D(
          { x: right.x * x + forward.x * depth, y, z: right.z * x + forward.z * depth },
          scalp.center,
        )
        const rise = Math.atan2(point.y, Math.hypot(point.x, point.z))
        if (rise < hairline3D(Math.atan2(point.x, point.z)) + 0.08) continue
        scalpPixels++
        if ((cover.get(key) ?? -Infinity) < depth) bare.push(key)
      }
      assert.ok(scalpPixels > 500, String(scalpPixels))
      assert.deepEqual(bare, [], id + ' at ' + degrees)
    }
  })
  test('RST-143 ' + id + ' hair stays out of the skull, neck and shoulders', () => {
    const transforms = matrices(body, poses[0]!)
    const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
    // Only the rim of the cap meets the skin.
    const cards = Array.from({ length: hair.positions.length / 3 }, (_, i) => i).slice(hair.rigid.length)
    assert.ok(cards.length > 3000)
    const inside = cards.filter((i) => {
      const { x, y, z } = vertex(hair, i)
      return rays.reduce((votes, ray) => votes + ray(x, y, z), 0) > 3
    })
    assert.deepEqual(inside, [])
  })
  test('RST-143 ' + id + ' cards fold along their spine and carry unit normals', () => {
    const start = hair.rigid.length
    let folds = 0
    for (let row = start; row < hair.positions.length / 3; row += 5) {
      const [left, middle, end] = [row, row + 2, row + 4].map((i) => vertex(hair, i)) as [Vector3D, Vector3D, Vector3D]
      const chord = { x: (left.x + end.x) / 2, y: (left.y + end.y) / 2, z: (left.z + end.z) / 2 }
      if (dot3D(subtract3D(middle, chord), subtract3D(middle, scalp.center)) > 0) folds++
      const normal = hair.normals.slice(3 * row, 3 * row + 3)
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-5)
    }
    assert.ok(folds / ((hair.positions.length / 3 - start) / 5) > 0.95, String(folds))
  })
}

const mean = (v: number, part: 0 | 1 | 2) =>
  Array.from({ length: 200 }, (_, i) => hairTone3D(0.26 + (0.7 * i) / 200, v * scalpBand)[part]).reduce(
    (a, b) => a + b,
  ) / 200
test('RST-143 strands darken at the root, vary across a tuft and fade into the skin at the hairline', () => {
  assert.ok(mean(0, 1) < 0.9 * mean(0.3, 1))
  assert.ok(mean(0.42, 0) > 1.3 * mean(0.15, 0))
  const row = Array.from({ length: 128 }, (_, i) => hairTone3D(0.25 + i / 1024, 0.4)[1])
  assert.ok(Math.max(...row) - Math.min(...row) > 0.2)
  assert.equal(mean(1.01, 2), 0)
  assert.ok(mean(1 / scalpBand, 2) > 0.6)
})
