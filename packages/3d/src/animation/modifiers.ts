import {
  clamp,
  findSubject,
  subtract3D,
  type Entity,
  type Simulation,
  type ModifierTarget,
  type SkeletonModifier,
} from '@automataframework/core'
import { vector, type Chain } from '../pose/pose-intent.ts'
import { poseFrame } from '../pose/solver.ts'
import { twoBone } from '../geometry/two-bone.ts'
import { writePose, type PoseLayer } from '../rig/pose.ts'
import { socketPose } from '../figure-content/sockets.ts'

export function corrections(
  simulation: Simulation,
  entity: Entity,
  modifiers: readonly SkeletonModifier[],
  values: Record<string, number | boolean>,
  matrices: number[],
): PoseLayer {
  return (local, rig, root) => {
    const frame = poseFrame(local, rig, root)
    const resolve = (target: ModifierTarget) => {
      if ('position3D' in target) return target.position3D
      if ('subject' in target) {
        const place = findSubject(simulation, target.subject)?.place
        return place && 'z' in place ? place : undefined
      }
      // A socket sees the layers and all earlier corrections in this tick.
      writePose(rig, local, root, matrices)
      return vector(socketPose(simulation, entity, target.socket))
    }
    for (const item of modifiers) {
      if (item.type !== 'twoBoneIK') continue
      const weight = clamp(typeof item.weight === 'string' ? Number(values[item.weight]) : (item.weight ?? 1))
      if (!weight) continue
      const chain: Chain = [index(item.root), index(item.middle), index(item.tip)]
      function index(name: string) {
        return rig.joints.findIndex((joint) => joint.name === name)
      }
      if (chain.some((joint) => joint < 0)) continue
      const target = resolve(item.target)
      if (!target) continue
      const origin = vector(frame.world(chain[0])),
        middle = vector(frame.world(chain[1])),
        tip = vector(frame.world(chain[2]))
      const pole = item.pole ? resolve(item.pole) : middle
      if (pole) frame.bones(chain, twoBone(origin, middle, tip, target, subtract3D(pole, origin)), weight)
    }
  }
}
