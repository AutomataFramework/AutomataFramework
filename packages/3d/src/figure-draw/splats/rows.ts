import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'

export const splatRoot = attachment<Float32Array, readonly number[]>()
export const splatIndices = attachment<Geometry, number[]>()

export function selectRows(data: Float32Array, indices: number[], width: number) {
  const rows = derived(data, new Float32Array(indices.length * width))
  for (const [index, source] of indices.entries())
    rows.set(data.subarray(source * width, source * width + width), index * width)
  return rows
}
