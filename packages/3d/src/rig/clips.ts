import { multiplyQuaternions, type Result } from '@automataframework/core'
import { boneNames } from './names.ts'
import type { RawClip } from '../models/clips.ts'
import type { Model } from '../models/model.ts'
import { multiply, transform as sceneTransform, type Matrix4 } from '../geometry/matrix.ts'
import { nodeMatrix3D, decompose3D, type Rig } from './rig.ts'

/** Animates one channel of a bound joint. */
export type ClipTrack = {
  joint: number
  path: 'position3D' | 'rotation3D' | 'scale3D'
  times: Float32Array
  values: Float32Array
  step: boolean
}
/** Groups animation tracks bound to a rig. */
export type Clip3D = { name: string; seconds: number; loop: boolean; tracks: readonly ClipTrack[] }

function foldedKeys(path: ClipTrack['path'], values: Float32Array, matrix: Matrix4) {
  const transform = decompose3D(matrix)
  if (!transform) return
  const { rotation3D: turn, scale3D: scale } = transform
  const result = new Float32Array(values.length)
  for (let offset = 0; offset < values.length; offset += path === 'rotation3D' ? 4 : 3) {
    const x = values[offset]!,
      y = values[offset + 1]!,
      z = values[offset + 2]!
    if (path === 'position3D') {
      const point = sceneTransform(matrix, { x, y, z })
      result.set([point.x, point.y, point.z], offset)
    } else if (path === 'scale3D') {
      result.set([scale.x * x, scale.y * y, scale.z * z], offset)
    } else {
      const w = values[offset + 3]!
      const rotation = multiplyQuaternions(turn, { x, y, z, w })
      const product = [rotation.x, rotation.y, rotation.z, rotation.w]
      const length = Math.sqrt(product.reduce((sum, value) => sum + value * value, 0))
      if (!length) return
      result.set(
        product.map((value) => value / length),
        offset,
      )
    }
  }
  return result
}

const paths = { translation: 'position3D', rotation: 'rotation3D', scale: 'scale3D' } as const
/**
 * Resolves imported animation channels to rig joints.
 * @param raw - Imported animation.
 * @param rig - Destination skeleton.
 * @param model - Model containing source nodes.
 * @param file - Source path for diagnostics.
 * @param names - Bone naming convention.
 */
export function bindClip(
  raw: RawClip,
  rig: Rig,
  model: Pick<Model, 'source'>,
  file: string,
  names = boneNames(),
): Result<Clip3D> {
  const tracks: ClipTrack[] = []
  const { nodes } = model.source
  const parents = new Map<number, number>()
  for (const [index, entry] of nodes.entries()) for (const child of entry.children) parents.set(child, index)
  const joints = new Map(rig.joints.map((joint, index) => [joint.name, index]))
  const jointOf = (index: number) => {
    const name = nodes[index]?.name
    return typeof name === 'string' && name ? joints.get(names(name)) : undefined
  }
  let seconds = 0
  for (const { node, path, times, values, step } of raw.channels) {
    const joint = jointOf(node)
    const fail = (reason: string): Result<Clip3D> => ({
      ok: false,
      problems: [
        {
          file,
          line: 1,
          message: file + ' clip ' + raw.name + ' targets ' + (nodes[node]?.name || node) + reason + '.',
          fix: 'Check the node hierarchy and map the channel to a rig joint.',
        },
      ],
    })
    if (joint === undefined) return fail(', which the rig lacks')
    let matrix: Matrix4 | undefined
    const seen = new Set([node])
    for (
      let parent = parents.get(node);
      parent !== undefined && jointOf(parent) === undefined;
      parent = parents.get(parent)
    ) {
      if (seen.has(parent)) return fail(' under a loop of nodes')
      seen.add(parent)
      const local = nodeMatrix3D(nodes[parent]!)
      matrix = matrix ? multiply(local, matrix) : local
    }
    const keys = matrix ? foldedKeys(paths[path], values, matrix) : values
    if (!keys) return fail(' with a singular transform')
    tracks.push({ joint, path: paths[path], times, values: keys, step })
    const end = times[times.length - 1]!
    if (end > seconds) seconds = end
  }
  return { ok: true, value: { name: raw.name, seconds, loop: true, tracks } }
}

export function blend(first: ArrayLike<number>, second: ArrayLike<number>, weight: number, size: number) {
  let sign = 1
  if (size === 4) {
    let dot = 0
    for (let axis = 0; axis < 4; axis++) dot += first[axis]! * second[axis]!
    if (dot < 0) sign = -1
  }
  const result: number[] = []
  for (let axis = 0; axis < size; axis++) result.push(first[axis]! * (1 - weight) + sign * second[axis]! * weight)
  if (size === 4) {
    const length = Math.sqrt(result.reduce((sum, value) => sum + value * value, 0))
    return result.map((value) => value / length)
  }
  return result
}

export function applyTrack3D(track: ClipTrack, seconds: number, weight: number, local: number[]) {
  const { times, values, step, joint, path } = track
  const size = path === 'rotation3D' ? 4 : 3
  const key = (index: number) => values.subarray(index * size, (index + 1) * size)
  let low = 0,
    high = times.length
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2)
    if (times[middle]! <= seconds) low = middle
    else high = middle
  }
  const start = times[low]!
  const sample =
    !step && seconds > start && high < times.length
      ? blend(key(low), key(high), (seconds - start) / (times[high]! - start), size)
      : key(low)
  const offset = joint * size
  const mixed = blend(local.slice(offset, offset + size), sample, weight, size)
  for (let axis = 0; axis < size; axis++) local[offset + axis] = mixed[axis]!
}
