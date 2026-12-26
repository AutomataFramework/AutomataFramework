import { figureOffset } from '../../shaders/shared/layout.ts'
import { attachment } from '../../geometry/attachment.ts'
import { jointLimit3D } from '../../geometry/rows.ts'
import type { Batch3D } from '../../geometry/batches.ts'

// Parts share the pose submitted for one draw. Live actors also reuse their uniform storage across frames.
const poses = attachment<Float32Array, Float32Array>()
const actors = attachment<object, Map<number, Float32Array>>()
export const preparedPose = (rows: Float32Array) => poses.get(rows)
export function poseUniforms(rows: Float32Array, batch?: Batch3D) {
  const existing = preparedPose(rows)
  if (existing) return existing
  const live = batch?.geometry.live
  const id = batch?.uniforms[figureOffset.owner] ?? 0
  const records = live ? (actors.get(live) ?? new Map<number, Float32Array>()) : undefined
  const values = records?.get(id) ?? new Float32Array(jointLimit3D * 12)
  if (live && records) {
    actors.set(live, records)
    records.set(id, values)
  }
  values.set(rows)
  poses.set(rows, values)
  return values
}
