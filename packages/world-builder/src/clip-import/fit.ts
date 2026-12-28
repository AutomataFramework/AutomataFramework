import { add3D, cosine, multiplyQuaternions, scale3D, sine, subtract3D, type Vector3D } from '@automataframework/core'
import { alignRigs, compose, fitPose, type BoneMap, type Rig, type RigJoint } from '@automataframework/3d/scene'
import type { BvhMotion } from './bvh.ts'

export type ClipImport = {
  readonly id: string
  readonly sourceMap: BoneMap
  readonly frames: readonly [number, number]
  readonly loop: boolean
  readonly root: 'inPlace' | 'travel'
  readonly credit: {
    readonly dataset: string
    readonly licence: 'CC0-1.0' | 'CC-BY-4.0' | 'MIT'
    readonly licenceUrl: string
    readonly line: string
    readonly url: string
    readonly changes: string
  }
}

type Target = { readonly rig: Rig; readonly map: BoneMap }
export type FittedClip = {
  readonly rig: Rig
  readonly frameSeconds: number
  readonly tracks: readonly { node: number; path: 'rotation' | 'translation'; values: Float32Array }[]
}

const identity = { x: 0, y: 0, z: 0, w: 1 }
const halfDegreeRadians = 0.008726646259971648
const axes = { X: 'x', Y: 'y', Z: 'z' } as const

function captureRig(motion: BvhMotion, map: BoneMap) {
  const joints: RigJoint[] = []
  const root = motion.joints[0]!
  if (map.hips !== root.name) throw Error('Map hips to the BVH root "' + root.name + '".')
  const names = Object.values(map)
  if (new Set(names).size !== names.length) throw Error('Map each bone to a different BVH joint.')
  for (const name of names)
    if (motion.joints.filter((joint) => joint.channels.length && joint.name === name).length !== 1)
      throw Error('Map each bone to a unique BVH joint. Check "' + name + '".')
  for (const { name, parent, offset3D } of motion.joints) {
    const position3D = { ...offset3D }
    // Captures with a zero root offset store their standing height in the first position key.
    if (parent === -1 && !position3D.y) {
      position3D.y = motion.values[root.channels.indexOf('Yposition')] ?? 0
      if (!position3D.y) throw Error('The capture needs a hip height to scale travel.')
    }
    const base = joints[parent]?.bind
    const world = base ? add3D(position3D, { x: base[12]!, y: base[13]!, z: base[14]! }) : position3D
    joints.push({
      name,
      parent,
      position3D,
      rotation3D: identity,
      scale3D: { x: 1, y: 1, z: 1 },
      bind: compose(world),
      inverseBind: compose(scale3D(world, -1)),
    })
  }
  return { rig: { joints }, map }
}

function sample(motion: BvhMotion, index: number, rest: Vector3D) {
  let cursor = index * (motion.values.length / motion.frames)
  const rotations = new Float32Array(motion.joints.length * 4)
  const hips3D = { ...rest }
  for (const [slot, joint] of motion.joints.entries()) {
    let turn = identity
    for (const channel of joint.channels) {
      const value = motion.values[cursor++]!
      const axis = axes[channel[0] as keyof typeof axes]
      if (channel.endsWith('position')) {
        if (!slot) hips3D[axis] = value
      } else {
        const half = value * halfDegreeRadians
        turn = multiplyQuaternions(turn, { ...identity, [axis]: sine(half), w: cosine(half) })
      }
    }
    rotations.set([turn.x, turn.y, turn.z, turn.w], slot * 4)
  }
  return { rotations, hips3D }
}

function keys(rows: number[][], loop: boolean, rotation: boolean) {
  const last = rows.length - 1
  const count = last < 8 ? last : 8
  const result = new Float32Array(rows.length * rows[0]!.length)
  let previous = [0, 0, 0, 1]
  for (const [index, row] of rows.entries()) {
    const weight = loop && index > last - count ? (index - last + count) / count : 0
    const dot = (other: number[]) => row.reduce((sum, value, axis) => sum + value * other[axis]!, 0)
    const sign = rotation && dot(rows[0]!) < 0 ? -1 : 1
    for (const [axis, value] of row.entries()) row[axis] = value * (1 - weight) + sign * rows[0]![axis]! * weight
    const scale = rotation ? (dot(previous) < 0 ? -1 : 1) / Math.sqrt(dot(row)) : 1
    const steps = rotation ? 32767 : 10000
    previous = row.map((value) => Math.round(value * scale * steps) / steps)
    result.set(previous, index * row.length)
  }
  if (!result.every(Number.isFinite)) throw Error('The fitted keys exceed the float range.')
  return result
}

/** Fit an inclusive, one-based cut. Unanimated joints inherit their local rest transforms at playback. */
export function fitClip(motion: BvhMotion, template: Target, options: ClipImport): FittedClip {
  const [first, last] = options.frames
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || last > motion.frames)
    throw Error('Choose a frame range from 1 to ' + motion.frames + '.')
  const source = captureRig(motion, options.sourceMap)
  const alignment = alignRigs(source, template)
  const hips = template.rig.joints.findIndex((joint) => joint.name === template.map.hips)
  if (hips < 0) throw Error('Map hips to a joint of the template.')
  const frames = Array.from({ length: last - first + 1 }, (_, index) => {
    const frame = sample(motion, first - 1 + index, alignment.sourceHips3D)
    return fitPose({ ...source, ...frame }, template, alignment)
  })
  const tracks: FittedClip['tracks'][number][] = []
  for (const [node, match] of alignment.matches.entries()) {
    if (!match) continue
    const turns = frames.map(({ rotations }) => Array.from(rotations.subarray(4 * node, 4 * node + 4)))
    tracks.push({ node, path: 'rotation', values: keys(turns, options.loop, true) })
    if (node !== hips) continue
    const start = frames[0]!.hips3D
    const travel = subtract3D(frames.at(-1)!.hips3D, start)
    const positions = frames.map(({ hips3D }, index) => {
      const point = add3D(template.rig.joints[hips]!.position3D, hips3D)
      if (options.root === 'inPlace') {
        const line = add3D(start, scale3D(travel, index / (last - first || 1)))
        point.x -= line.x
        point.z -= line.z
      }
      return [point.x, point.y, point.z]
    })
    tracks.push({ node, path: 'translation', values: keys(positions, options.loop, false) })
  }
  return { rig: template.rig, frameSeconds: motion.frameSeconds, tracks }
}
