import type { Result } from '@automataframework/core'
import { boneNames3D } from '../bone-names/names.ts'
import type { RawClip3D } from '../gltf-clips/read.ts'
import type { Model3D } from '../gltf-meshes/model.ts'
import { multiply3D, transform3D, type Matrix4 } from '../maths/matrix.ts'
import { nodeMatrix3D, decompose3D, type Rig3D } from '../rig/rig.ts'

export type ClipTrack3D = {
  joint: number
  path: 'position3D' | 'rotation3D' | 'scale3D'
  times: Float32Array
  values: Float32Array
  step: boolean
}
export type Clip3D = { name: string; seconds: number; loop: boolean; tracks: readonly ClipTrack3D[] }

function foldedKeys(path: ClipTrack3D['path'], values: Float32Array, matrix: Matrix4) {
  const transform = decompose3D(matrix)
  if (!transform) return
  const { rotation3D: turn, scale3D: scale } = transform
  const result = new Float32Array(values.length)
  for (let offset = 0; offset < values.length; offset += path === 'rotation3D' ? 4 : 3) {
    const x = values[offset]!,
      y = values[offset + 1]!,
      z = values[offset + 2]!
    if (path === 'position3D') {
      const point = transform3D(matrix, { x, y, z })
      result.set([point.x, point.y, point.z], offset)
    } else if (path === 'scale3D') {
      result.set([scale.x * x, scale.y * y, scale.z * z], offset)
    } else {
      const w = values[offset + 3]!
      const product = [
        turn.w * x + turn.x * w + turn.y * z - turn.z * y,
        turn.w * y - turn.x * z + turn.y * w + turn.z * x,
        turn.w * z + turn.x * y - turn.y * x + turn.z * w,
        turn.w * w - turn.x * x - turn.y * y - turn.z * z,
      ]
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
export function bindClip3D(
  raw: RawClip3D,
  rig: Rig3D,
  model: Pick<Model3D, 'source'>,
  file: string,
  names = boneNames3D(),
): Result<Clip3D> {
  const tracks: ClipTrack3D[] = []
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
      matrix = matrix ? multiply3D(local, matrix) : local
    }
    const keys = matrix ? foldedKeys(paths[path], values, matrix) : values
    if (!keys) return fail(' with a singular transform')
    tracks.push({ joint, path: paths[path], times, values: keys, step })
    const end = times[times.length - 1]!
    if (end > seconds) seconds = end
  }
  return { ok: true, value: { name: raw.name, seconds, loop: true, tracks } }
}

function blend(first: ArrayLike<number>, second: ArrayLike<number>, weight: number, size: number) {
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

export function applyTrack3D(track: ClipTrack3D, seconds: number, weight: number, local: number[]) {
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
