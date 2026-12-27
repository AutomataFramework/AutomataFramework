import { add3D, hostOf, type Entity, type Simulation } from '@automataframework/core'
import { loaded } from '../../figure-content/play.ts'
import { invert3D, multiply, type Matrix4 } from '../../geometry/matrix.ts'
import { vector, type Frame } from '../../pose/pose-intent.ts'
import { alignRigs, fitPose, type FitAlignment } from '../../rig-fit/fit.ts'
import { blend } from '../../rig/clips.ts'
import { humanJoints, type HumanBone } from '../../rig/human.ts'
import { boneNames } from '../../rig/names.ts'
import { pose, type LocalPose } from '../../rig/pose.ts'
import { decompose3D, rig as rigComponent, type Rig } from '../../rig/rig.ts'
import { move } from './constraint.ts'

const canonical = boneNames()
function skeleton(rig: Rig) {
  const names = new Map(rig.joints.map(({ name }) => [canonical(name), name]))
  const map: Partial<Record<HumanBone, string>> = {}
  for (const bone of Object.keys(humanJoints) as HumanBone[]) {
    const name = names.get(canonical(humanJoints[bone])) ?? names.get(bone)
    if (name) map[bone] = name
  }
  return { rig, map, hips: rig.joints.findIndex((joint) => joint.name === map.hips) }
}

type Pair = { source: ReturnType<typeof skeleton>; target: ReturnType<typeof skeleton>; aligned: FitAlignment }
const alignments = Symbol('rig alignments')
function pair(simulation: Simulation, from: Rig, to: Rig) {
  const { parts } = hostOf(simulation.entities)
  let pairs = parts.get(alignments) as WeakMap<Rig, WeakMap<Rig, Pair>> | undefined
  if (!pairs) parts.set(alignments, (pairs = new WeakMap()))
  let targets = pairs.get(from)
  if (!targets) pairs.set(from, (targets = new WeakMap()))
  const saved = targets.get(to)
  if (saved) return saved
  const source = skeleton(from)
  const target = skeleton(to)
  const result = { source, target, aligned: alignRigs(source, target) }
  targets.set(to, result)
  return result
}

function capture(actor: Entity, source: Pair['source']) {
  const { matrices, root } = actor.get(pose)!
  const inverseRoot = invert3D(new Float32Array(root))
  if (!inverseRoot || !matrices.length) return
  const worlds: Matrix4[] = []
  const rotations = new Float32Array(source.rig.joints.length * 4)
  let hips3D = { x: 0, y: 0, z: 0 }
  for (const [index, joint] of source.rig.joints.entries()) {
    // Skin matrices include placement and inverse bind. Neither belongs to the captured motion.
    const skin = new Float32Array(matrices.slice(index * 16, index * 16 + 16))
    const world = multiply(skin, joint.bind)
    worlds.push(world)
    const parent = joint.parent < 0 ? inverseRoot : invert3D(worlds[joint.parent]!)
    const local = parent && decompose3D(multiply(parent, world))
    if (!local) return
    const { x, y, z, w } = local.rotation3D
    rotations.set([x, y, z, w], index * 4)
    if (index === source.hips) hips3D = vector(multiply(inverseRoot, world))
  }
  return { ...source, rotations, hips3D }
}

type Context = { simulation: Simulation; entity: Entity; rig: Rig; local: LocalPose; model(): Frame }
export function retarget({ from }: { from: string }, context: Context, weight: number) {
  const { simulation, entity, rig, local } = context
  for (const actor of simulation.query(rigComponent, pose)) {
    if (actor === entity) continue
    const figure = loaded(simulation.entities, actor.get(rigComponent)!.figure)
    if (figure.id !== from && figure.model !== from) continue
    const { source, target, aligned } = pair(simulation, figure.rig, rig)
    const frame = capture(actor, source)
    if (!frame) continue
    const fitted = fitPose(frame, target, aligned)
    for (const [index, match] of aligned.matches.entries()) {
      if (!match) continue
      const start = index * 4
      const current = local.rotations.slice(start, start + 4)
      const turn = fitted.rotations.subarray(start, start + 4)
      local.rotations.splice(start, 4, ...blend(current, turn, weight, 4))
    }
    if (aligned.matches[target.hips]) {
      const rest = vector(rig.joints[target.hips]!.bind)
      move(context.model(), local, target.hips, add3D(rest, fitted.hips3D), weight)
    }
    return
  }
}
