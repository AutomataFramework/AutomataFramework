import {
  clamp,
  findSubject,
  type Entity,
  type Simulation,
  type ModifierTarget,
  type SkeletonModifier,
} from '@automataframework/core'
import { vector } from '../pose/pose-intent.ts'
import { poseFrame } from '../pose/solver.ts'
import { solve } from './solvers/table.ts'
import { path3D } from '../camera-content/path.ts'
import { writePose, type PoseLayer } from '../rig/pose.ts'
import { compose } from '../geometry/matrix.ts'
import { socketInPose } from '../figure-content/sockets.ts'

/** Apply skeleton modifiers in order after the figure's motion layers.
 * @param simulation - Current simulation for subject and path lookups.
 * @param entity - Figure whose sockets can be targets.
 * @param modifiers - Corrections in application order.
 * @param values - Animation parameters for named weights.
 */
export function modifierLayer(
  simulation: Simulation,
  entity: Entity,
  modifiers: readonly SkeletonModifier[],
  values: Record<string, number | boolean> = {},
): PoseLayer {
  const share = (value: string | number = 1) => clamp(typeof value === 'string' ? Number(values[value]) : value)
  return (local, rig, root) => {
    const frame = poseFrame(local, rig, root)
    const resolve = (target: ModifierTarget) => {
      if ('position3D' in target) return target.position3D
      if ('subject' in target) {
        const place = findSubject(simulation, target.subject)?.place
        return place && 'z' in place ? place : undefined
      }
      // A socket sees the layers and all earlier corrections in this tick.
      const matrices: number[] = []
      writePose(rig, local, root, matrices)
      return vector(socketInPose(simulation, entity, target.socket, matrices))
    }
    const context = {
      simulation,
      entity,
      rig,
      frame,
      local,
      model: () => poseFrame(local, rig, compose({ x: 0, y: 0, z: 0 })),
      index: (name: string) => rig.joints.findIndex((joint) => joint.name === name),
      resolve,
      path: (id: string) => simulation.content(path3D, id),
    }
    for (const item of modifiers) {
      const weight = share(item.weight) * (item.type === 'physicalBone' ? share(item.blend) : 1)
      if (weight || item.type === 'physicalBone') solve(item, context, weight)
    }
  }
}
