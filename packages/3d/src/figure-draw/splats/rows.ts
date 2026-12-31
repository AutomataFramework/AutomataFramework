import type { Vector3 } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'

type PreparedRegion = {
  region: number
  covered: number
  minimum: Vector3
  maximum: Vector3
  centre: Vector3
  full: Geometry | undefined
  clear: Geometry
  levels: { solid: Geometry | undefined; start: number; count: number }[]
}
export const preparedLevels = attachment<Geometry, PreparedRegion[]>()
export const splatRoot = attachment<Float32Array, readonly number[]>()
export const splatIndices = attachment<Geometry, number[]>()

export function selectRows(data: Float32Array, indices: number[], width: number) {
  const rows = derived(data, new Float32Array(indices.length * width))
  const input = new Uint32Array(data.buffer, data.byteOffset, data.length)
  const output = new Uint32Array(rows.buffer)
  let offset = 0
  for (const point of indices) for (let i = 0; i < width; i++) output[offset++] = input[point * width + i]!
  return rows
}
