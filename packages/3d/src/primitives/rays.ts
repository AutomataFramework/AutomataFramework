import { type Vector3D, normalize3D, scale3D, add3D, subtract3D, cross, dot } from '@automataframework/core'
import type { TriangleMesh } from './meshes.ts'
/** Defines a picking ray by origin and direction. */
export type Ray = { readonly origin3D: Vector3D; readonly direction3D: Vector3D }
/** Reports a hit's distance, position and normal, or null for a miss. */
export type RayCollision = { distance: number; position3D: Vector3D; normal3D: Vector3D } | null
/** Encloses geometry between axis-aligned limits. */
export type BoundingBox = { readonly low3D: Vector3D; readonly high3D: Vector3D }
const axes = ['x', 'y', 'z'] as const
/** Check whether two axis-aligned boxes overlap or share a boundary.
 * @param first - Bounds of the first object.
 * @param second - Bounds of the second object.
 * @example `boxesTouch(playerBox, wallBox)`
 */
export function boxesTouch(first: BoundingBox, second: BoundingBox) {
  return axes.every((axis) => first.high3D[axis] >= second.low3D[axis] && second.high3D[axis] >= first.low3D[axis])
}
/** Find the first box face ahead of a ray, or return null on a miss.
 * @param ray - Origin and direction to test.
 * @param box - Axis-aligned bounds.
 * @example `rayBox(ray, box)`
 */
export function rayBox(ray: Ray, box: BoundingBox): RayCollision {
  const direction = normalize3D(ray.direction3D)
  let near = -Infinity,
    far = Infinity
  let enter = { x: 0, y: 0, z: 0 },
    leave = enter
  for (const axis of axes) {
    const start = ray.origin3D[axis],
      step = direction[axis]
    const low = box.low3D[axis] - start,
      high = box.high3D[axis] - start
    if (!step) {
      if (low > 0 || high < 0) return null
      continue
    }
    const first = (step > 0 ? low : high) / step,
      last = (step > 0 ? high : low) / step
    if (first > near) {
      near = first
      enter = { x: 0, y: 0, z: 0, [axis]: -Math.sign(step) }
    }
    if (last < far) {
      far = last
      leave = { x: 0, y: 0, z: 0, [axis]: Math.sign(step) }
    }
  }
  const distance = near >= 0 ? near : far
  if (near > far || far < 0 || !Number.isFinite(distance)) return null
  return {
    distance,
    position3D: add3D(ray.origin3D, scale3D(direction, distance)),
    normal3D: near >= 0 ? enter : leave,
  }
}
/** Find the nearest forward intersection with a sphere, or return null on a miss.
 * @param ray - Origin and direction to test.
 * @param centre - Centre of the sphere.
 * @param radius - Distance to the surface.
 * @example `raySphere(ray, centre, 1)`
 */
export function raySphere(ray: Ray, centre: Vector3D, radius: number): RayCollision {
  const direction = normalize3D(ray.direction3D)
  if (!dot(direction, direction)) return null
  const offset = subtract3D(centre, ray.origin3D)
  const along = dot(offset, direction)
  const half = Math.sqrt(radius * radius - dot(offset, offset) + along * along)
  const distance = along >= half ? along - half : along + half
  if (!(distance >= 0)) return null
  const position3D = add3D(ray.origin3D, scale3D(direction, distance))
  return { distance, position3D, normal3D: normalize3D(subtract3D(position3D, centre)) }
}
/** Intersect a ray with either side of a triangle, returning null on a miss.
 * @param ray - Origin and direction to test.
 * @param first - First vertex.
 * @param second - Second vertex.
 * @param third - Third vertex, completing the winding that determines the normal.
 * @example `rayTriangle(ray, first, second, third)`
 */
export function rayTriangle(ray: Ray, first: Vector3D, second: Vector3D, third: Vector3D): RayCollision {
  const direction = normalize3D(ray.direction3D)
  const across = subtract3D(second, first),
    up = subtract3D(third, first)
  const side = cross(direction, up),
    determinant = dot(across, side)
  if (!determinant) return null
  const offset = subtract3D(ray.origin3D, first),
    other = cross(offset, across)
  const u = dot(offset, side) / determinant,
    v = dot(direction, other) / determinant
  const distance = dot(up, other) / determinant
  if (u < 0 || v < 0 || u + v > 1 || distance < 0) return null
  return {
    distance,
    position3D: add3D(ray.origin3D, scale3D(direction, distance)),
    normal3D: normalize3D(cross(across, up)),
  }
}
/** Find the closest triangle hit in a mesh, or return null on a miss.
 * @param ray - Origin and direction to test.
 * @param mesh - Vertex positions in xyz triples and triangle indices.
 * @example `rayMesh(ray, createMeshBox())`
 */
export function rayMesh(ray: Ray, { positions, indices }: TriangleMesh): RayCollision {
  function vertex(index: number) {
    const start = indices[index]! * 3
    return { x: positions[start]!, y: positions[start + 1]!, z: positions[start + 2]! }
  }
  let nearest: RayCollision = null
  for (let index = 0; index < indices.length; index += 3) {
    const hit = rayTriangle(ray, vertex(index), vertex(index + 1), vertex(index + 2))
    if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit
  }
  return nearest
}
