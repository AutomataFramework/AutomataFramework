import { type Batch3D } from '../../index.ts'
import { modelColumn } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import { uniforms3D } from '../pbr/vertices.ts'
import { type ModernSettings3D } from '../materials/settings.ts'

export function figureData3D(
  batch: Batch3D,
  projection: Float32Array,
  root: Vector3D,
  settings: ModernSettings3D,
  opacity: number,
  bindProbes = settings.bindProbes,
) {
  const data = uniforms3D()
  data.set(batch.uniforms)
  data.set(projection)
  for (const column of [0, 4, 8, 12]) {
    const { x, y, z } = modelColumn(projection, batch.uniforms, column)
    data.set([x, y, z, Number(column === 12)], 80 + column)
  }
  const rim = batch.joints ? (settings.film?.figureRim ?? 0) : 0
  data.set([0.46 * rim, 0.72 * rim, rim, opacity], 40)
  bindProbes?.(root, data)
  return data
}
