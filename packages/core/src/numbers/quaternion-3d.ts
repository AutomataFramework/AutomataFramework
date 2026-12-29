import { arcCosine, cosine, sine } from './angles.ts'
import type { Vector3D } from './vector-3d.ts'

/** Represents a rotation with four components. */
export type Quaternion = Vector3D & { w: number }

/**
 * Multiplies two rotations in the supplied order.
 * @param left - Left quaternion.
 * @param right - Right quaternion.
 */
export function multiplyQuaternions(left: Quaternion, right: Quaternion) {
  return {
    x: left.w * right.x + left.x * right.w + left.y * right.z - left.z * right.y,
    y: left.w * right.y - left.x * right.z + left.y * right.w + left.z * right.x,
    z: left.w * right.z + left.x * right.y - left.y * right.x + left.z * right.w,
    w: left.w * right.w - left.x * right.x - left.y * right.y - left.z * right.z,
  }
}

/**
 * Returns a unit rotation, using identity for a zero quaternion.
 * @param quaternion - Rotation to normalize.
 */
export function normalizeQuaternion(quaternion: Quaternion): Quaternion {
  const scale = Math.max(Math.abs(quaternion.x), Math.abs(quaternion.y), Math.abs(quaternion.z), Math.abs(quaternion.w))
  if (!scale || !Number.isFinite(scale)) return { x: 0, y: 0, z: 0, w: 1 }
  const x = quaternion.x / scale
  const y = quaternion.y / scale
  const z = quaternion.z / scale
  const w = quaternion.w / scale
  const length = Math.sqrt(x * x + y * y + z * z + w * w)
  return { x: x / length, y: y / length, z: z / length, w: w / length }
}

/**
 * Rotates around the positive Y axis.
 * @param radians - Signed yaw angle.
 * @example `yawQuaternion(player.facing.value)`
 */
export function yawQuaternion(radians: number): Quaternion {
  return { x: 0, y: sine(radians / 2), z: 0, w: cosine(radians / 2) }
}

/**
 * Interpolates rotations along the shorter arc.
 * @param from - Starting orientation.
 * @param to - Destination orientation.
 * @param share - Fraction of the arc to travel.
 */
export function slerpQuaternions(from: Quaternion, to: Quaternion, share: number): Quaternion {
  const start = normalizeQuaternion(from)
  const end = normalizeQuaternion(to)
  const dot = start.x * end.x + start.y * end.y + start.z * end.z + start.w * end.w
  const direction = dot < 0 ? -1 : 1
  let left = 1 - share
  let right = share
  if (Math.abs(dot) <= 0.9995) {
    const angle = arcCosine(Math.abs(dot))
    const divisor = sine(angle)
    left = sine(left * angle) / divisor
    right = sine(right * angle) / divisor
  }
  right *= direction
  return normalizeQuaternion({
    x: left * start.x + right * end.x,
    y: left * start.y + right * end.y,
    z: left * start.z + right * end.z,
    w: left * start.w + right * end.w,
  })
}
