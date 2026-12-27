import {
  scale3D,
  type Vector3D,
  add3D,
  arcCosine,
  clamp,
  cross,
  length3D,
  normalize3D,
  sine,
  subtract3D,
} from '@automataframework/core'
import type { Quaternion } from './matrix.ts'

export function perpendicular(axis: Vector3D) {
  const reference = Math.abs(axis.x) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }
  return normalize3D(cross(axis, reference))
}

export function rotation(from: Vector3D, to: Vector3D): Quaternion {
  if (!length3D(from) || !length3D(to)) return { x: 0, y: 0, z: 0, w: 1 }
  const start = normalize3D(from)
  const end = normalize3D(to)
  const sum = add3D(start, end)
  // The bisector gives the half angle. Opposite directions admit any perpendicular axis.
  if (length3D(sum) < 1e-12) return { ...perpendicular(start), w: 0 }
  const halfway = normalize3D(sum)
  return { ...cross(start, halfway), w: length3D(sum) / 2 }
}

/**
 * Rotate each original bone vector independently in the input coordinate frame.
 * pole3D is a direction toward which the joint should bend.
 * @param root3D - Start of the first bone.
 * @param joint3D - Joint between the bones.
 * @param tip3D - End of the second bone.
 * @param target3D - Desired tip position.
 * @param pole3D - Point guiding the bend.
 */
export function twoBone(root3D: Vector3D, joint3D: Vector3D, tip3D: Vector3D, target3D: Vector3D, pole3D: Vector3D) {
  const upper = subtract3D(joint3D, root3D)
  const lower = subtract3D(tip3D, joint3D)
  const first = length3D(upper)
  const second = length3D(lower)
  const target = subtract3D(target3D, root3D)
  const distance = length3D(target)
  const minimum = Math.abs(first - second)
  const reach = clamp(distance, minimum, first + second)
  const axis = normalize3D(distance ? target : first ? upper : lower)

  let along = first
  let height = 0
  if (distance <= minimum) {
    if (second > first) along = -first
  } else if (distance < first + second) {
    const ratio = clamp((reach * reach + (first - second) * (first + second)) / (2 * reach * first), -1, 1)
    const angle = arcCosine(ratio)
    along = first * ratio
    height = first * sine(angle)
  }

  const normal = cross(axis, normalize3D(pole3D))
  const bend = length3D(normal) < 1e-12 ? perpendicular(axis) : normalize3D(cross(normal, axis))
  const elbow = add3D(scale3D(axis, along), scale3D(bend, height))
  return {
    upper: rotation(upper, elbow),
    lower: rotation(lower, subtract3D(scale3D(axis, reach), elbow)),
  }
}
