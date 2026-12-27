import { lerp, type Vector3D, type SkeletonModifier } from '@automataframework/core'
import { invert3D, transform } from '../../geometry/matrix.ts'
import { vector, type Frame } from '../../pose/pose-intent.ts'
import type { LocalPose } from '../../rig/pose.ts'
import { decompose3D } from '../../rig/rig.ts'

function blend(values: number[], joint: number, target: Vector3D, weight: number) {
  const start = joint * 3
  for (const [index, value] of [target.x, target.y, target.z].entries())
    values[start + index] = lerp(values[start + index]!, value, weight)
}

export function move(frame: Frame, local: LocalPose, joint: number, position: Vector3D, weight: number) {
  const inverse = invert3D(frame.world(frame.parent(joint)))
  if (inverse) blend(local.positions, joint, transform(inverse, position), weight)
}

export function constrain(
  frame: Frame,
  local: LocalPose,
  joint: number,
  source: number,
  copy: Extract<SkeletonModifier, { type: 'boneConstraint' }>['copy'],
  weight: number,
) {
  const target = decompose3D(frame.world(source))
  if (!target) return
  if (copy.includes('position')) move(frame, local, joint, target.position3D, weight)
  if (copy.includes('rotation')) frame.turn(joint, target.rotation3D, weight)
  if (copy.includes('scale')) {
    const size = target.scale3D
    const current = decompose3D(frame.world(joint))
    if (!current) return
    const { x, y, z } = current.scale3D
    const scale = vector(local.scales, joint * 3)
    blend(
      local.scales,
      joint,
      { x: (scale.x * size.x) / x, y: (scale.y * size.y) / y, z: (scale.z * size.z) / z },
      weight,
    )
  }
}
