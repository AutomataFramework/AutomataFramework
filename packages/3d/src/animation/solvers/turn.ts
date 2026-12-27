import {
  clamp,
  cosine,
  length3D,
  multiplyQuaternions,
  normalize3D,
  scale3D,
  sine,
  type Vector3D,
} from '@automataframework/core'
import { transform } from '../../geometry/matrix.ts'
import { rotation } from '../../geometry/two-bone.ts'
import type { Frame } from '../../pose/pose-intent.ts'
import { decompose3D } from '../../rig/rig.ts'

const forward = { x: 0, y: 0, z: 1 }

export function turn(
  frame: Frame,
  joint: number,
  direction: Vector3D,
  weight: number,
  axis = forward,
  maxDegrees = 180,
) {
  const matrix = frame.world(joint)
  const facing = decompose3D(matrix)
  if (!facing || !maxDegrees) return
  const change = rotation(transform(matrix, axis, 0), direction)
  if (!length3D(change)) return
  const limit = clamp(maxDegrees, 0, 180) * (Math.PI / 360)
  const minimum = cosine(limit)
  const delta = change.w < minimum ? { ...scale3D(normalize3D(change), sine(limit)), w: minimum } : change
  frame.turn(joint, multiplyQuaternions(delta, facing.rotation3D), weight)
}
