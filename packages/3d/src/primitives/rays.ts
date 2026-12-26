import { type Vector3D, normalize3D, scale3D, add3D, subtract3D, cross3D, dot3D } from '@automataframework/core'
import type { TriangleMesh3D } from './meshes.ts'
export type Ray3D = { readonly origin3D: Vector3D; readonly direction3D: Vector3D }
export type RayCollision3D = { distance: number; position3D: Vector3D; normal3D: Vector3D } | null
export type BoundingBox3D = { readonly low3D: Vector3D; readonly high3D: Vector3D }
const axes = ['x', 'y', 'z'] as const
export function boxesTouch3D(first: BoundingBox3D, second: BoundingBox3D) {
  return axes.every((axis) => first.high3D[axis] >= second.low3D[axis] && second.high3D[axis] >= first.low3D[axis])
}
export function rayBox3D(ray: Ray3D, box: BoundingBox3D): RayCollision3D {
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
export function raySphere3D(ray: Ray3D, centre: Vector3D, radius: number): RayCollision3D {
  const direction = normalize3D(ray.direction3D)
  if (!dot3D(direction, direction)) return null
  const offset = subtract3D(centre, ray.origin3D)
  const along = dot3D(offset, direction)
  const half = Math.sqrt(radius * radius - dot3D(offset, offset) + along * along)
  const distance = along >= half ? along - half : along + half
  if (!(distance >= 0)) return null
  const position3D = add3D(ray.origin3D, scale3D(direction, distance))
  return { distance, position3D, normal3D: normalize3D(subtract3D(position3D, centre)) }
}
export function rayTriangle3D(ray: Ray3D, first: Vector3D, second: Vector3D, third: Vector3D): RayCollision3D {
  const direction = normalize3D(ray.direction3D)
  const across = subtract3D(second, first),
    up = subtract3D(third, first)
  const side = cross3D(direction, up),
    determinant = dot3D(across, side)
  if (!determinant) return null
  const offset = subtract3D(ray.origin3D, first),
    other = cross3D(offset, across)
  const u = dot3D(offset, side) / determinant,
    v = dot3D(direction, other) / determinant
  const distance = dot3D(up, other) / determinant
  if (u < 0 || v < 0 || u + v > 1 || distance < 0) return null
  return {
    distance,
    position3D: add3D(ray.origin3D, scale3D(direction, distance)),
    normal3D: normalize3D(cross3D(across, up)),
  }
}
export function rayMesh3D(ray: Ray3D, { positions, indices }: TriangleMesh3D): RayCollision3D {
  function vertex(index: number) {
    const start = indices[index]! * 3
    return { x: positions[start]!, y: positions[start + 1]!, z: positions[start + 2]! }
  }
  let nearest: RayCollision3D = null
  for (let index = 0; index < indices.length; index += 3) {
    const hit = rayTriangle3D(ray, vertex(index), vertex(index + 1), vertex(index + 2))
    if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit
  }
  return nearest
}
