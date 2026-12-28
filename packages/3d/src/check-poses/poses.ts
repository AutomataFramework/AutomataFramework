import { cosine, multiplyQuaternions, sine } from '@automataframework/core'
import { humanJoints, type BoneMap, type HumanBone } from '../rig/human.ts'
import { boneNames } from '../rig/names.ts'
import type { Rig } from '../rig/rig.ts'
import { bendLimits } from './limits.ts'

const canonical = boneNames()
type Limits = (typeof bendLimits)[HumanBone]
const other: Limits = { x: [-30, 30], y: [-30, 30], z: [-30, 30] }

/**
 * Return rest and both ends of each local bend, with xyzw quaternions in rig order.
 * @param rig - Skeleton with local rest rotations.
 * @param map - Joint names keyed by human part, for a custom skeleton.
 */
export function checkPoses(
  rig: Rig,
  map?: BoneMap,
): readonly { readonly name: string; readonly rotations: Float32Array }[] {
  const rest = new Float32Array(rig.joints.length * 4)
  const names = new Map<string, number>()
  const assigned = new Set(Object.values(map ?? {}))
  const recognised = new Map<string, number>()
  const remaining = new Set<number>()
  for (const [index, { name, rotation3D }] of rig.joints.entries()) {
    const { x, y, z, w } = rotation3D
    rest.set([x, y, z, w], index * 4)
    names.set(name, index)
    if (!assigned.has(name)) {
      recognised.set(canonical(name), index)
      recognised.set(name, index)
    }
    remaining.add(index)
  }
  const poses: { name: string; rotations: Float32Array }[] = [{ name: 'rest', rotations: rest }]
  function add(index: number, part: string, limits: Limits) {
    const joint = rig.joints[index]!
    for (const axis of ['x', 'y', 'z'] as const) {
      const pair = limits[axis]
      if (!pair) continue
      for (const [end, degrees] of pair.entries()) {
        const angle = (degrees * Math.PI) / 360
        const delta = { x: 0, y: 0, z: 0, w: cosine(angle), [axis]: sine(angle) }
        const turn = multiplyQuaternions(joint.rotation3D, delta)
        const rotations = rest.slice()
        rotations.set([turn.x, turn.y, turn.z, turn.w], index * 4)
        poses.push({ name: part + '.' + axis + (end ? '.most' : '.least'), rotations })
      }
    }
  }
  for (const part of Object.keys(humanJoints) as HumanBone[]) {
    const name = humanJoints[part]
    const mapped = map?.[part]
    const index =
      mapped === undefined
        ? (recognised.get(name) ?? recognised.get(part) ?? recognised.get(canonical(name)))
        : names.get(mapped)
    if (index !== undefined && remaining.delete(index)) add(index, part, bendLimits[part])
  }
  for (const index of remaining) {
    const { name } = rig.joints[index]!
    // Intermediate human vertebrae and finger segments follow the trunk, neck and hands.
    if (
      /^(?:spine_0[245]|spineMiddle|neck_02|(?:thumb|index|middle|ring|pinky)_(?:metacarpal|0[123])_[lr])$/.test(name)
    )
      continue
    add(index, name, other)
  }
  return poses
}

// Old pose filters keep their labels for one release, including on rigs missing the joint.
const aliases = new Map([
  ['spine_01', 'spine.x.most'],
  ['spine_03', 'chest.y.least'],
  ['spine_04', 'chest.z.least'],
  ['spine_05', 'chest.x.least'],
  ['upperarm_l', 'leftUpperArm.z.least'],
  ['upperarm_r', 'rightUpperArm.z.least'],
  ['lowerarm_l', 'leftLowerArm.x.most'],
  ['lowerarm_r', 'rightLowerArm.x.most'],
  ['neck_01', 'neck.y.most'],
  ['thigh_l', 'leftUpperLeg.x.least'],
])

export function mappedParts(joints?: Readonly<Record<string, string>>): BoneMap {
  const map: Partial<Record<HumanBone, string>> = {}
  for (const [source, target] of Object.entries(joints ?? {})) {
    for (const part of Object.keys(humanJoints) as HumanBone[])
      if (target === part || canonical(target) === canonical(humanJoints[part])) map[part] = source
  }
  return map
}

export function selectedPoses(rig: Rig | undefined, names?: readonly string[], map?: BoneMap) {
  const poses = checkPoses(rig ?? { joints: [] }, map)
  if (!names) return poses
  const lookup = new Map(poses.map(({ name, rotations }) => [name, rotations]))
  return names.map((name) => {
    const alias = aliases.get(name)
    const rotations = lookup.get(alias ?? name)
    if (!rotations && !alias && rig) throw new RangeError('Unknown check pose ' + name)
    return { name, rotations: rotations ?? poses[0]!.rotations }
  })
}
