import {
  cross,
  length3D,
  multiplyQuaternions,
  scale3D,
  subtract3D,
  type Quaternion,
  type Vector3D,
} from '@automataframework/core'
import { compose, transform } from '../geometry/matrix.ts'
import { rotation } from '../geometry/two-bone.ts'
import { inverse, vector } from '../pose/pose-intent.ts'
import type { BoneMap, HumanBone } from '../rig/human.ts'
import type { Rig } from '../rig/rig.ts'

type Skeleton = { readonly rig: Rig; readonly map: BoneMap }

/** Rest offsets in target joint order and the scale for motion from the source hips. */
export type FitAlignment = {
  readonly matches: readonly ({ readonly source: number; readonly offset: Quaternion } | undefined)[]
  readonly sourceHips3D: Vector3D
  readonly hipScale: number
}

const chains = [
  ['hips', 'spine', 'chest', 'neck', 'head'],
  ['leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand'],
  ['rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand'],
  ['leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes'],
  ['rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes'],
] as const
const identity = { x: 0, y: 0, z: 0, w: 1 }
const origin = { x: 0, y: 0, z: 0 }

function unit({ x, y, z, w }: Quaternion): Quaternion {
  const length = Math.sqrt(x * x + y * y + z * z + w * w)
  return { x: x / length, y: y / length, z: z / length, w: w / length }
}

function worldTurns(rig: Rig, rotations?: Float32Array) {
  const turns: Quaternion[] = []
  for (const [index, joint] of rig.joints.entries()) {
    const start = index * 4
    const local = rotations ? { ...vector(rotations, start), w: rotations[start + 3]! } : joint.rotation3D
    turns.push(unit(multiplyQuaternions(turns[joint.parent] ?? identity, unit(local))))
  }
  return turns
}

function rest({ rig, map }: Skeleton) {
  const joints = new Map(rig.joints.map((joint, index) => [joint.name, index]))
  const index = (bone: HumanBone) => (map[bone] === undefined ? undefined : joints.get(map[bone]))
  const position = (joint: number) => vector(rig.joints[joint]!.bind)
  const hips = index('hips')
  return { index, position, hips3D: hips === undefined ? origin : position(hips), turns: worldTurns(rig) }
}

// A straight capture limb has no rest bend to define roll. Use the forward pole
// to complete both frames, then turn the swung normal around the target axis.
function limbFrame(source: Vector3D, target: Vector3D) {
  const swing = rotation(source, target)
  const forward = { x: 0, y: 0, z: 1 }
  const first = cross(source, forward)
  const second = cross(target, forward)
  if (!length3D(first) || !length3D(second)) return swing
  const normal = transform(compose(origin, swing), first, 0)
  return multiplyQuaternions(rotation(normal, second), swing)
}

/**
 * Precompute the turns between corresponding rest frames. Reuse the result for every frame.
 * @param source - Capture rig and its bone names.
 * @param target - Receiving rig and its bone names.
 */
export function alignRigs(source: { rig: Rig; map: BoneMap }, target: { rig: Rig; map: BoneMap }): FitAlignment {
  const from = rest(source)
  const to = rest(target)
  const matches = Array<FitAlignment['matches'][number]>(target.rig.joints.length).fill(undefined)
  for (const chain of chains) {
    const joints = chain.flatMap((bone) => {
      const first = from.index(bone)
      const second = to.index(bone)
      return first === undefined || second === undefined ? [] : [{ bone, first, second }]
    })
    // Truncated chains (for example, legs mapped only to the ankle) have no
    // terminal axis to carry the roll. Keep their independent direction fits.
    const complete = joints.at(-1)?.bone === chain.at(-1)
    let alignment = identity
    for (const [index, { bone, first, second }] of joints.entries()) {
      const child = joints[index + 1]
      const turn = source.rig.joints[first]!.rotation3D
      const unframed = complete && !turn.x && !turn.y && !turn.z
      if (child) {
        const sourceAxis = subtract3D(from.position(child.first), from.position(first))
        const targetAxis = subtract3D(to.position(child.second), to.position(second))
        const limb = bone.endsWith('Arm') || bone.endsWith('Leg')
        alignment = unframed && limb ? limbFrame(sourceAxis, targetAxis) : rotation(sourceAxis, targetAxis)
      } else if (!unframed) alignment = identity
      // A capture leaf has no direction or authored rest axes. Carry its parent's
      // frame through the end of the chain so only the captured local turn remains.
      const adjusted = multiplyQuaternions(inverse(alignment), to.turns[second]!)
      matches[second] = { source: first, offset: multiplyQuaternions(inverse(from.turns[first]!), adjusted) }
    }
  }
  const hipScale =
    from.index('hips') === undefined || to.index('hips') === undefined
      ? 0
      : from.hips3D.y
        ? to.hips3D.y / from.hips3D.y
        : 1
  return { matches, sourceHips3D: from.hips3D, hipScale }
}

/**
 * Transfer a frame between skeletons. Returns local XYZW rotations and hip displacement from target rest.
 * @param source - Capture rig, bone names, local rotations in joint order and absolute model-space hips.
 * @param target - Receiving rig and its bone names. Unmapped joints keep their local rest turns.
 * @param aligned - Alignment computed for this ordered pair of rigs and maps.
 */
export function fitPose(
  source: { readonly rig: Rig; readonly map: BoneMap; readonly rotations: Float32Array; readonly hips3D: Vector3D },
  target: { readonly rig: Rig; readonly map: BoneMap },
  aligned: FitAlignment,
): { readonly rotations: Float32Array; readonly hips3D: Vector3D } {
  const frame = worldTurns(source.rig, source.rotations)
  const worlds: Quaternion[] = []
  const rotations = new Float32Array(target.rig.joints.length * 4)
  for (const [index, joint] of target.rig.joints.entries()) {
    const parent = worlds[joint.parent] ?? identity
    const match = aligned.matches[index]
    let local = joint.rotation3D
    if (match) {
      const world = unit(multiplyQuaternions(frame[match.source]!, match.offset))
      worlds.push(world)
      local = unit(multiplyQuaternions(inverse(parent), world))
    } else worlds.push(unit(multiplyQuaternions(parent, local)))
    const { x, y, z, w } = local
    rotations.set(match && w < 0 ? [-x, -y, -z, -w] : [x, y, z, w], index * 4)
  }
  return { rotations, hips3D: scale3D(subtract3D(source.hips3D, aligned.sourceHips3D), aligned.hipScale) }
}
