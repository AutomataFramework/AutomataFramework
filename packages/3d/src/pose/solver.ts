import {
  multiplyQuaternions,
  springToward,
  ticksPerSecond,
  type WorldQuery3D,
  type Spring,
} from '@automataframework/core'
import { decompose3D, type Rig } from '../rig/rig.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
import type { LocalPose, PoseLayer } from '../rig/pose.ts'
import {
  append,
  inverse,
  vector,
  type Frame,
  type Chain,
  type PoseSolverSettings,
  type PoseSolverState,
  type PoseIntent,
} from './pose-intent.ts'
import { plantFeet } from './feet.ts'
import { reachArm, gripHand } from './reach.ts'
import { look } from './look.ts'
export { createPoseSolver, type PoseSolverSettings, type PoseSolverState, type PoseIntent } from './pose-intent.ts'

function landmarks(rig: Rig) {
  const names = new Map(rig.joints.map((joint, index) => [joint.name, index]))
  function limb(side: string, part: string, end: string): Chain | undefined {
    const upper = names.get('upper' + part + side),
      lower = names.get('lower' + part + side),
      tip = names.get(end + side)
    if (upper !== undefined && lower !== undefined && tip !== undefined) return [upper, lower, tip]
  }
  return {
    hips: names.get('hips'),
    head: names.get('head'),
    neck: names.get('neck'),
    legs: [limb('Left', 'Leg', 'foot'), limb('Right', 'Leg', 'foot')].filter((chain) => chain !== undefined),
    left: limb('Left', 'Arm', 'hand'),
    right: limb('Right', 'Arm', 'hand'),
  }
}
function ease(spring: Spring, on: boolean) {
  return springToward(spring, on ? 1 : 0, { speed: 3, bounce: 0 }, 1 / ticksPerSecond).value
}
function newSpring() {
  return { value: 0, velocity: 0 }
}
export function poseFrame(local: LocalPose, rig: Rig, root: Matrix4) {
  const parent = (index: number) => rig.joints[index]!.parent
  const rotation = (index: number) => ({ ...vector(local.rotations, index * 4), w: local.rotations[index * 4 + 3]! })
  const world: Frame['world'] = (index) =>
    index < 0
      ? root
      : append(
          world(parent(index)),
          vector(local.positions, index * 3),
          rotation(index),
          vector(local.scales, index * 3),
        )
  const orientation = (index: number) => decompose3D(world(index))!.rotation3D
  const turn: Frame['turn'] = (index, target, weight) => {
    const from = rotation(index)
    const to = multiplyQuaternions(inverse(orientation(parent(index))), target)
    const sign = from.x * to.x + from.y * to.y + from.z * to.z + from.w * to.w < 0 ? -1 : 1
    const values = (['x', 'y', 'z', 'w'] as const).map((key) => from[key] * (1 - weight) + sign * weight * to[key])
    const length = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0))
    local.rotations.splice(index * 4, 4, ...values.map((value) => value / length))
  }
  const frame: Frame = {
    world,
    parent,
    turn,
    bones([upper, lower], change, weight) {
      const second = multiplyQuaternions(change.lower, orientation(lower))
      turn(upper, multiplyQuaternions(change.upper, orientation(upper)), weight)
      turn(lower, second, weight)
    },
  }

  return frame
}
/**
 * Builds a pose layer that solves the requested movement.
 * @param intent - Desired motion.
 * @param query - World contacts to query.
 * @param state - Persistent solver state.
 * @param settings - Solver tuning.
 */
export function poseSolverLayer(
  intent: PoseIntent,
  query: WorldQuery3D,
  state: PoseSolverState,
  settings: PoseSolverSettings = {},
): PoseLayer {
  return (local, rig, root) => {
    const parts = landmarks(rig)
    const frame = poseFrame(local, rig, root)
    if (parts.legs.length) plantFeet(frame, parts.legs, parts.hips, local, intent, state, query, settings, ease)
    const grips: Array<() => void> = []
    for (const side of ['left', 'right'] as const) {
      const chain = parts[side]
      if (!chain) continue
      const reach = intent.reach?.hand === side ? intent.reach : undefined
      if (reach) {
        const arm = (state.arms[side] ??= { weight: newSpring(), grip: newSpring(), reach })
        arm.reach = { ...reach, target3D: { ...reach.target3D } }
        if (reach.grip3D) arm.turn = { ...reach.grip3D }
      }
      const arm = state.arms[side]
      if (!arm) continue
      reachArm(frame, rig, chain, arm.reach.target3D, ease(arm.weight, !!reach))
      const weight = ease(arm.grip, !!reach?.grip3D)
      const grip = arm.turn
      if (grip) grips.push(() => gripHand(frame, chain, grip, weight))
    }
    if (parts.head !== undefined) {
      if (intent.lookAt3D) state.lookAt3D = { ...intent.lookAt3D }
      if (state.lookAt3D)
        look(frame, parts.head, parts.neck, state.lookAt3D, ease((state.look ??= newSpring()), !!intent.lookAt3D))
    }
    for (const grip of grips) grip()
  }
}
