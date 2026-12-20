import type { Result } from '@automataframework/core'
import { boneNames3D } from '../bone-names/names.ts'
import type { RawClip3D } from '../gltf-clips/read.ts'
import type { Model3D } from '../gltf-meshes/model.ts'
import type { Rig3D } from '../rig/rig.ts'

export type ClipTrack3D = {
  joint: number
  path: 'position3D' | 'rotation3D' | 'scale3D'
  times: Float32Array
  values: Float32Array
  step: boolean
}
export type Clip3D = { name: string; seconds: number; loop: boolean; tracks: readonly ClipTrack3D[] }

const paths = { translation: 'position3D', rotation: 'rotation3D', scale: 'scale3D' } as const
export function bindClip3D(
  raw: RawClip3D,
  rig: Rig3D,
  model: Pick<Model3D, 'source'>,
  file: string,
  names = boneNames3D(),
): Result<Clip3D> {
  const tracks: ClipTrack3D[] = []
  let seconds = 0
  for (const { node, path, times, values, step } of raw.channels) {
    const name = model.source.nodes[node]?.name
    const mapped = typeof name === 'string' && name ? names(name) : undefined
    const joint = rig.joints.findIndex((entry) => entry.name === mapped)
    if (joint < 0)
      return {
        ok: false,
        problems: [
          {
            file,
            line: 1,
            message: file + ' clip ' + raw.name + ' targets ' + (name || node) + ', which the rig lacks.',
            fix: 'Map the node to a rig joint or remove its channel.',
          },
        ],
      }
    tracks.push({ joint, path: paths[path], times, values, step })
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
