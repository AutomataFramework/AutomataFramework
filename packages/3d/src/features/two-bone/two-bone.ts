import {
  type Vector3D,
  add3D,
  arcCosine,
  clamp,
  cross3D,
  length3D,
  normalize3D,
  sine,
  subtract3D,
} from '@automataframework/core'
import type { Quaternion3D } from '../maths/matrix.ts'

function scale(vector: Vector3D, factor: number) {
  return { x: vector.x * factor, y: vector.y * factor, z: vector.z * factor }
}

function perpendicular(axis: Vector3D) {
  const reference = Math.abs(axis.x) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }
  return normalize3D(cross3D(axis, reference))
}

function rotation(from: Vector3D, to: Vector3D): Quaternion3D {
  if (!length3D(from) || !length3D(to)) return { x: 0, y: 0, z: 0, w: 1 }
  const start = normalize3D(from)
  const end = normalize3D(to)
  const sum = add3D(start, end)
  // The bisector gives the half angle. Opposite directions admit any perpendicular axis.
  if (length3D(sum) < 1e-12) return { ...perpendicular(start), w: 0 }
  const halfway = normalize3D(sum)
  return { ...cross3D(start, halfway), w: length3D(sum) / 2 }
}

/**
 * Rotate each original bone vector independently in the input coordinate frame.
 * pole3D is a direction toward which the joint should bend.
 */
export function twoBone3D(root3D: Vector3D, joint3D: Vector3D, tip3D: Vector3D, target3D: Vector3D, pole3D: Vector3D) {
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
    const ratio = (reach * reach + (first - second) * (first + second)) / (2 * reach * first)
    const angle = arcCosine(clamp(ratio, -1, 1))
    along = first * ratio
    height = first * sine(angle)
  }

  const normal = cross3D(axis, normalize3D(pole3D))
  const bend = length3D(normal) < 1e-12 ? perpendicular(axis) : normalize3D(cross3D(normal, axis))
  const elbow = add3D(scale(axis, along), scale(bend, height))
  return {
    upper: rotation(upper, elbow),
    lower: rotation(lower, subtract3D(scale(axis, reach), elbow)),
  }
}
