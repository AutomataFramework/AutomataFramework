import { angleOf, distance3D, type Entity, type Simulation } from '@automataframework/core'
import { pose as poseComponent, type PoseLayer, type Figure } from '@automataframework/3d/scene'
import { motion, type GroundQuery } from '../gait/motion-intent.ts'
import { frame3D } from '../gait/frame.ts'
import { action } from './actions.ts'
import { body, bodyIntent } from '../gait/body.ts'
import { hands } from './hands.ts'
import { gazePoint } from '../face/gaze.ts'
import { face } from './face.ts'
import { cycle } from '../gait/cycle.ts'
import { gait } from '../gait/gait.ts'

/**
 * Builds a procedural pose layer from an actor's motion.
 * @param entity - Entity with motion state.
 * @param figure - Figure whose rig will be posed.
 * @param ground - Ground sampler for the feet.
 * @param simulation - Resolves a named gaze subject each tick.
 */
export function proceduralLayer(
  entity: Entity,
  figure: Figure,
  ground: GroundQuery,
  simulation?: Simulation,
): PoseLayer {
  return (local, rig, root) => {
    if (rig !== figure.rig) throw Error('Use the figure being stepped.')
    const { intent, feet } = entity.get(motion)!
    const frame = frame3D(local, rig, intent.position3D, angleOf(intent.facing3D.x, intent.facing3D.z))
    const solved = entity.get(poseComponent)!
    const previous = solved.root
    const position3D = { x: previous[12]!, y: previous[13]!, z: previous[14]! }
    const reset = !feet.tick || distance3D(position3D, intent.position3D) > 1.5
    root.set(frame.root)
    solved.root = Array.from(root)
    const pose = action(bodyIntent(intent, feet, reset), root)
    const stride = cycle(frame, pose, feet)
    body(frame, pose, feet.tick, stride)
    gait(frame, pose, feet, ground, stride, solved.matrices)
    hands(frame, pose, stride.run * stride.weight)
    const target = pose.gaze && gazePoint(frame, pose.gaze.target, figure, simulation)
    face(frame, pose, feet, reset, target)
    feet.tick++
  }
}
