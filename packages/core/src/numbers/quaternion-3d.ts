import type { Vector3D } from './vector-3d.ts'

export type Quaternion3D = Vector3D & { w: number }

export function multiplyQuaternions3D(left: Quaternion3D, right: Quaternion3D) {
  return {
    x: left.w * right.x + left.x * right.w + left.y * right.z - left.z * right.y,
    y: left.w * right.y - left.x * right.z + left.y * right.w + left.z * right.x,
    z: left.w * right.z + left.x * right.y - left.y * right.x + left.z * right.w,
    w: left.w * right.w - left.x * right.x - left.y * right.y - left.z * right.z,
  }
}
