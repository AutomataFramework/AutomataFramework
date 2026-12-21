import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross3D, subtract3D, dot3D, length3D, clamp, type Vector3D } from '@automataframework/core'
import {
  appearance3D,
  defaultAppearance3D,
  shapeBody3D,
  fitGarment3D,
  stitchGarment3D,
  drapeGarment3D,
  buildOutfit3D,
} from '../src/author.ts'
import { skin, matrices, poses } from './poses.ts'
import { intersections } from './intersections.ts'

const cell = (y: number) => Math.floor(y * 20)
function distanceToBody(points: Vector3D[], indices: number[]) {
  const bins = new Map<number, number[]>()
  for (let i = 0; i < indices.length; i += 3) {
    const heights = indices.slice(i, i + 3).map((index) => points[index]!.y)
    for (let k = cell(Math.min(...heights)) - 1; k <= cell(Math.max(...heights)) + 1; k++) {
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k)!.push(i)
    }
  }
  return (point: Vector3D) => {
    let best = Infinity
    for (const i of bins.get(cell(point.y)) ?? []) {
      const a = points[indices[i]!]!,
        b = points[indices[i + 1]!]!,
        c = points[indices[i + 2]!]!
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a),
        ap = subtract3D(point, a)
      const normal = cross3D(ab, ac),
        area = dot3D(normal, normal)
      const height = dot3D(normal, ap)
      if (height * height >= area * best) continue
      const u = dot3D(cross3D(ap, ac), normal),
        v = dot3D(cross3D(ab, ap), normal)
      if (area && u >= 0 && v >= 0 && u + v <= area) best = (height * height) / area
      else
        for (const [start, end] of [
          [a, b],
          [b, c],
          [c, a],
        ] as const) {
          const edge = subtract3D(end, start),
            offset = subtract3D(point, start)
          const t = clamp(dot3D(edge, offset) / (dot3D(edge, edge) || 1))
          const distance = (offset.x - t * edge.x) ** 2 + (offset.y - t * edge.y) ** 2 + (offset.z - t * edge.z) ** 2
          best = Math.min(best, distance)
        }
    }
    return Math.sqrt(best)
  }
}
for (const base of ['automata-boy', 'automata-girl'] as const)
  test('RST-117 stitched vertex clearance in rest and ten poses on ' + base, { timeout: 60000 }, () => {
    const recipe = defaultAppearance3D(base)
    const body = shapeBody3D(base, recipe.body)
    const item = recipe.outfit[0]!
    const mesh = drapeGarment3D(body, stitchGarment3D(fitGarment3D(body, item), item.seams))
    assert.ok(mesh.ease.length >= 2000)
    for (const pose of poses) {
      const transforms = matrices(body, pose)
      const distance = distanceToBody(skin(body, transforms), body.indices)
      const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
      const vertices = skin(mesh, transforms)
      for (const { x, y, z } of vertices)
        assert.ok(rays.reduce((votes, ray) => votes + ray(x, y, z), 0) <= 3, pose.join() + ' inside body')
      const errors = vertices.map((p, i) => mesh.ease[i]! - distance(p))
      const worst = Math.max(...errors)
      assert.ok(worst <= 0.001, pose.join() + ' missed ease by ' + worst + ' metres')
    }
  })

for (const id of ['keeper', 'watchman'])
  test('RST-117 every ' + id + ' garment clears the body at rest', { timeout: 60000 }, () => {
    const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
    const recipe = appearance3D(JSON.parse(readFileSync(path, 'utf8')))
    const body = shapeBody3D(recipe.base, recipe.body)
    const transforms = matrices(body, poses[0]!)
    const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
    // The trunk closes across each armhole inside the arm, and a sleeve closes inside the trunk.
    const shoulders = body.rig.joints.flatMap(({ name, bind }) =>
      name.startsWith('upperarm_') ? [{ x: bind[12]!, y: bind[13]!, z: bind[14]! }] : [],
    )
    const joined = (point: Vector3D) => shoulders.some((joint) => length3D(subtract3D(joint, point)) < 0.2)
    for (const [index, mesh] of buildOutfit3D(body, recipe.outfit).layers.entries()) {
      // The sole takes the place of the bare foot's own sole, which the boot hides.
      const welt = recipe.outfit[index]!.slot === 'feet' ? 0.026 : 0
      const inside = skin(mesh, transforms).flatMap(({ x, y, z }, i) =>
        y >= welt && !joined({ x, y, z }) && rays.reduce((votes, ray) => votes + ray(x, y, z), 0) > 3
          ? [[i, x, y, z]]
          : [],
      )
      assert.deepEqual(inside, [], recipe.outfit[index]!.id + ' inside body')
    }
  })
