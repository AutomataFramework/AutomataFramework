import { figureOffset } from '../../shaders/shared/layout.ts'
import { type Batch } from '../../index.ts'
import { modelColumn } from '../../figure-draw/render/shared.ts'
import { srgbToLinear, type Vector3D } from '@automataframework/core'
import { uniforms3D } from '../vertices/vertices.ts'
import { type PhysicalSettings } from '../../look-engine/surface/settings.ts'

export function figureData3D(
  batch: Batch,
  projection: Float32Array,
  root: Vector3D,
  settings: PhysicalSettings,
  opacity: number,
  bindProbes = settings.bindProbes,
) {
  const data = uniforms3D()
  data.set(batch.uniforms)
  if (batch.shading === 'unlit')
    data.set(data.subarray(figureOffset.tint, figureOffset.owner).map(srgbToLinear), figureOffset.tint)
  data.set(projection)
  for (const column of [0, 4, 8, 12]) {
    const { x, y, z } = modelColumn(projection, batch.uniforms, column)
    data.set([x, y, z, Number(column === 12)], figureOffset.model + column)
  }
  const rim = batch.joints ? (settings.film?.figureRim ?? 0) : 0
  data.set([0.46 * rim, 0.72 * rim, rim, opacity], figureOffset.lighting)
  if (batch.shading !== 'unlit') bindProbes?.(root, data)
  return data
}
