import assert from 'node:assert/strict'
import { checkPoses } from '@automataframework/3d/bake'
import { cross, dot, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { poseMatrices } from '../src/garment-support/support.ts'
import type { finishGarment3D } from '../src/outfit/finish.ts'
import type { BodyMesh } from '../src/garment-cut/garment-fit.ts'
import { strike } from './layers.ts'
import { skin } from './poses.ts'
import { distanceTo } from './surface.ts'

type Surface = Parameters<typeof skin>[0] & { indices: ArrayLike<number>; normals: ArrayLike<number> }

export function collarIndices(mesh: ReturnType<typeof finishGarment3D>) {
  const collar = mesh.patches.findIndex(({ name }) => name === 'collar')
  assert.ok(collar >= 0)
  const first = mesh.patches.slice(0, collar).reduce((sum, { nu, nv }) => sum + nu * nv, 0)
  const { nu, nv } = mesh.patches[collar]!
  return patchIndices(mesh, first, nu * nv)
}

export function patchIndices(mesh: ReturnType<typeof finishGarment3D>, first: number, count: number) {
  const vertices = new Set(Array.from({ length: count }, (_, i) => first + i))
  const refined = mesh.patches.reduce((sum, patch) => sum + patch.nu * patch.nv, 0)
  for (const [i, [a, b]] of mesh.extraUVs.entries()) if (vertices.has(a) && vertices.has(b)) vertices.add(refined + i)
  const indices: number[] = []
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const triangle = mesh.indices.slice(i, i + 3)
    if (triangle.every((index) => vertices.has(index))) indices.push(...triangle)
  }
  return indices
}

function faces(points: Vector3D[], indices: ArrayLike<number>) {
  return Array.from({ length: indices.length / 3 }, (_, i) => {
    const a = points[indices[3 * i]!]!,
      b = points[indices[3 * i + 1]!]!,
      c = points[indices[3 * i + 2]!]!
    return {
      index: i,
      corners: [a, b, c],
      left: Math.min(a.x, b.x, c.x),
      right: Math.max(a.x, b.x, c.x),
      bottom: Math.min(a.y, b.y, c.y),
      top: Math.max(a.y, b.y, c.y),
      back: Math.min(a.z, b.z, c.z),
      front: Math.max(a.z, b.z, c.z),
    }
  })
}

const intersects = (edges: Vector3D[], triangle: Vector3D[]) =>
  edges.some((point, i) => strike(point, subtract3D(edges[(i + 1) % 3]!, point), triangle) <= 1)

/** Test edges in both directions to catch a fold piercing the interior of a long card. */
export function assertClear(body: BodyMesh, hair: Surface, garment: Surface, thickness?: number) {
  const poses = checkPoses(body.rig)
  assert.equal(poses.length, 95)
  assert.ok(garment.indices.length && hair.indices.length)
  const vertices = new Set(Array.from(hair.indices))
  const indices = Array.from(garment.indices)
  let closest = Infinity
  for (const [index, transform] of poseMatrices(body, poses).entries()) {
    const worn = skin(garment, transform)
    const points = skin(hair, transform)
    if (thickness !== undefined) {
      const gap = distanceTo(worn, indices)
      for (const vertex of vertices) closest = Math.min(closest, gap(points[vertex]!))
      assert.ok(closest > thickness, poses[index]!.name + ' shell gap ' + closest)
    }
    assert.equal(crossing(points, hair.indices, worn, indices), undefined, poses[index]!.name)
  }
}

const row = (y: number) => Math.floor(y / 0.02)
export function crossing(
  points: Vector3D[],
  cards: ArrayLike<number>,
  worn: Vector3D[],
  indices: ArrayLike<number>,
  accept?: (a: number, b: number) => boolean,
) {
  const cloth = faces(worn, indices)
  // Bucket in height so a full motion log need not compare every pair of faces.
  const buckets = new Map<number, typeof cloth>()
  for (const facet of cloth)
    for (let key = row(facet.bottom); key <= row(facet.top); key++) {
      const group = buckets.get(key) ?? []
      group.push(facet)
      buckets.set(key, group)
    }
  for (const [i, card] of faces(points, cards).entries()) {
    for (let key = row(card.bottom); key <= row(card.top); key++)
      for (const facet of buckets.get(key) ?? []) {
        if (
          card.bottom > facet.top ||
          card.top < facet.bottom ||
          card.left > facet.right ||
          card.right < facet.left ||
          card.back > facet.front ||
          card.front < facet.back
        )
          continue
        if (
          (intersects(card.corners, facet.corners) || intersects(facet.corners, card.corners)) &&
          (!accept || accept(i, facet.index))
        )
          return i
      }
  }
}

export function assertFolds(hair: Surface, center: Vector3D, first: number, end: number) {
  const point = (i: number) => ({
    x: hair.positions[3 * i]!,
    y: hair.positions[3 * i + 1]!,
    z: hair.positions[3 * i + 2]!,
  })
  let folds = 0
  for (let i = first; i < end; i += 3) {
    const middle = point(i + 1)
    const ridge = subtract3D(subtract3D(middle, point(i)), subtract3D(point(i + 2), middle))
    if (dot(ridge, subtract3D(middle, center)) > 0) folds++
  }
  assert.ok(folds / ((end - first) / 3) > 0.95, String(folds))
  for (let i = 0; i < end * 3; i += 3)
    assert.ok(Math.abs(Math.hypot(hair.normals[i]!, hair.normals[i + 1]!, hair.normals[i + 2]!) - 1) < 1e-5)
  for (let i = 0; i < hair.indices.length; i += 3) {
    const a = point(hair.indices[i]!),
      b = point(hair.indices[i + 1]!),
      c = point(hair.indices[i + 2]!)
    assert.ok(length3D(cross(subtract3D(b, a), subtract3D(c, a))) > 0, 'collapsed triangle ' + i / 3)
  }
}
