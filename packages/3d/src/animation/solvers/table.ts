import {
  distance3D,
  gameTick,
  hostOf,
  subtract3D,
  type Entity,
  type Simulation,
  type ModifierTarget,
  type SkeletonModifier,
  type Vector3D,
} from '@automataframework/core'
import type { Path } from '../../camera-content/path.ts'
import { twoBone } from '../../geometry/two-bone.ts'
import { vector, type Chain, type Frame } from '../../pose/pose-intent.ts'
import type { LocalPose } from '../../rig/pose.ts'
import { rig, type Rig } from '../../rig/rig.ts'
import { constrain, move } from './constraint.ts'
import { fabrik } from './fabrik.ts'
import { retarget } from './retarget.ts'
import { spline } from './spline.ts'
import { physicalPose } from './physical-bone.ts'
import { turn } from './turn.ts'

type Context = {
  simulation: Simulation
  entity: Entity
  rig: Rig
  frame: Frame
  model(): Frame
  local: LocalPose
  index(name: string): number
  resolve(target: ModifierTarget): Vector3D | undefined
  path(id: string): Path
}
type Modifiers = { [Item in SkeletonModifier as Item['type']]: Item }
type Solvers = { [Type in keyof Modifiers]?: (item: Modifiers[Type], context: Context, weight: number) => void }

function faceTarget(item: Modifiers['lookAt' | 'aim'], { frame, index, resolve }: Context, weight: number) {
  const joint = index(item.joint)
  if (joint < 0) return
  const target = resolve(item.target)
  if (!target) return
  const direction = subtract3D(target, vector(frame.world(joint)))
  turn(frame, joint, direction, weight, item.type === 'aim' ? item.axis3D : undefined, item.maxDegrees)
}

function bendChain(item: Modifiers['fabrikIK' | 'splineIK'], context: Context, weight: number) {
  const { frame } = context
  const root = context.index(item.root)
  const joints: number[] = []
  for (let joint = context.index(item.tip); joint >= 0; joint = frame.parent(joint)) {
    joints.push(joint)
    if (joint === root) break
  }
  if (joints.length < 2 || joints.at(-1) !== root) return
  joints.reverse()
  const points = joints.map((joint) => vector(frame.world(joint)))
  const lengths = points.slice(1).map((point, index) => distance3D(point, points[index]!))
  if (item.type === 'fabrikIK') {
    const target = context.resolve(item.target)
    if (!target) return
    fabrik(points, lengths, target, item.iterations)
  } else {
    spline(points, lengths, context.path(item.path))
    move(frame, context.local, root, points[0]!, weight)
  }
  for (const [index, length] of lengths.entries()) {
    if (!length) continue
    const child = joints[index + 1]!
    const axis = vector(context.local.positions, child * 3)
    const joint = joints[index]!
    const direction = subtract3D(points[index + 1]!, points[index]!)
    turn(frame, joint, direction, weight, axis)
  }
}

const solvers: Solvers = {
  physicalBone(item, { simulation, entity, frame, local, rig: skeleton }, weight) {
    const figure = entity.get(rig)?.figure
    const state = figure && physicalPose(hostOf(simulation.state), figure, gameTick(simulation), weight)
    if (!state) return
    for (const [joint, { name }] of skeleton.joints.entries()) {
      const bone = item.joints.includes(name) && state.pose.find((entry) => entry.bone === name)
      if (!bone) continue
      move(frame, local, joint, bone.position3D, state.weight)
      frame.turn(joint, bone.rotation, state.weight)
    }
  },
  retarget,
  lookAt: faceTarget,
  aim: faceTarget,
  fabrikIK: bendChain,
  splineIK: bendChain,
  boneConstraint(item, { model, local, index }, weight) {
    const joint = index(item.joint)
    const source = index(item.source)
    if (joint >= 0 && source >= 0 && joint !== source) constrain(model(), local, joint, source, item.copy, weight)
  },
  twoBoneIK(item, { frame, index, resolve }, weight) {
    const chain: Chain = [index(item.root), index(item.middle), index(item.tip)]
    if (chain.some((joint) => joint < 0)) return
    const target = resolve(item.target)
    if (!target) return
    const origin = vector(frame.world(chain[0])),
      middle = vector(frame.world(chain[1])),
      tip = vector(frame.world(chain[2]))
    const pole = item.pole ? resolve(item.pole) : middle
    if (pole) frame.bones(chain, twoBone(origin, middle, tip, target, subtract3D(pole, origin)), weight)
  },
}

export function solve<Type extends keyof Modifiers>(
  item: Modifiers[Type] & { type: Type },
  context: Context,
  weight: number,
) {
  solvers[item.type]?.(item, context, weight)
}
