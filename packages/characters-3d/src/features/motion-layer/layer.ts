import { angleOf, type Entity } from '@automataframework/core'
import { pose3D, type PoseLayer3D, type Figure3D } from '@automataframework/3d/scene'
import { motion3D, type GroundQuery3D } from '../motion-intent/intent.ts'
import { frame3D } from '../gait/frame.ts'
import { action } from '../actions/actions.ts'
import { body } from '../body-motion/body.ts'
import { hands } from '../hands/hands.ts'
import { face } from '../face-motion/face.ts'
import { cycle } from '../gait/cycle.ts'
import { gait } from '../gait/gait.ts'

export function proceduralLayer3D(entity: Entity, figure: Figure3D, ground: GroundQuery3D): PoseLayer3D {
  return (local, rig, root) => {
    if (rig !== figure.rig) throw Error('Use the figure being stepped.')
    const { intent, feet } = entity.get(motion3D)!
    const frame = frame3D(local, rig, intent.position3D, angleOf(intent.facing3D.x, intent.facing3D.z))
    root.set(frame.root)
    entity.get(pose3D)!.root = Array.from(root)
    const pose = action(intent, root)
    const stride = cycle(frame, pose, feet)
    body(frame, pose, feet.tick, stride)
    gait(frame, pose, feet, ground, stride)
    hands(frame, pose, stride.run * stride.weight)
    face(frame, pose, feet)
    feet.tick++
  }
}
