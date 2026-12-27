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
