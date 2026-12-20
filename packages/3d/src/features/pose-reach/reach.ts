import { cross3D, length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { multiply3D, transform3D, type Quaternion3D } from '../maths/matrix.ts'
import { twoBone3D } from '../two-bone/two-bone.ts'
import type { Rig3D } from '../rig/rig.ts'
import { vector, type Frame, type Chain } from '../pose-intent/intent.ts'

export function reachArm(frame: Frame, rig: Rig3D, chain: Chain, target: Vector3D, weight: number) {
  const [upper, lower, hand] = chain
  const parent = frame.world(rig.joints[upper]!.parent)
  const origin = vector(rig.joints[upper]!.bind)
  const elbow = subtract3D(vector(rig.joints[lower]!.bind), origin)
  const axis = subtract3D(vector(rig.joints[hand]!.bind), origin)
  const bend = cross3D(cross3D(axis, elbow), axis)
  const ancestor = rig.joints[rig.joints[upper]!.parent]
  const space = ancestor ? multiply3D(parent, ancestor.inverseBind) : parent
  const pole = transform3D(space, length3D(bend) ? bend : { x: 0, y: -1, z: 0 }, 0)
  const change = twoBone3D(
    vector(frame.world(upper)),
    vector(frame.world(lower)),
    vector(frame.world(hand)),
    target,
    pole,
  )
  frame.bones(chain, change, weight)
}
export function gripHand(frame: Frame, chain: Chain, turn: Quaternion3D, weight: number) {
  frame.turn(chain[2], turn, weight)
}
