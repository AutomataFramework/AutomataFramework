import { figureOffset, floatsPerRow } from '../../shaders/shared/layout.ts'
import { type Batch3D } from '../../index.ts'
import { irradianceAt3D, type LightField3D } from '../../index.ts'
import { probeStart } from '../../shaders/vintage/figures/slots.ts'
import { modelColumn } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import { uniforms3D } from '../scene/scene.ts'
import { type VintageSettings3D } from '../settings/settings.ts'

export function probe3D(
  field: LightField3D | undefined,
  position: Vector3D,
  normal: Vector3D,
  key: NonNullable<VintageSettings3D['lightKey']>,
) {
  if (!field) return Array<number>(3).fill(0.62 + normal.y * 0.12)
  const known = (name: string) => (field.sunKeys.includes(name) ? name : field.sunKeys[0]!)
  return irradianceAt3D(
    field,
    position,
    normal,
    typeof key === 'string' ? known(key) : { from: known(key.from), to: known(key.to), mix: key.mix },
  ).map((value) => 0.31 + 0.32 * Math.sqrt(value))
}
export function figureData3D(
  batch: Batch3D,
  projection: Float32Array,
  root: Vector3D,
  settings: VintageSettings3D,
  opacity: number,
) {
  const data = uniforms3D()
  data.set(batch.uniforms)
  data[figureOffset.bark] = Number(batch.bark ?? false)
  data[figureOffset.cutout] = Number(!!batch.geometry.cutout)
  data.set(projection)
  for (const column of [0, 4, 8, 12]) {
    const { x, y, z } = modelColumn(projection, batch.uniforms, column)
    data.set([x, y, z, Number(column === 12)], figureOffset.model + column)
  }
  data.set([...(settings.atmosphere.daylight ?? [1, 1, 1]), opacity], figureOffset.lighting)
  if (batch.shading === 'unlit') return data
  // Sample the SH lobe on each side of the three axes once per draw.
  for (let index = 0; index < 6; index++) {
    const sign = index % 2 ? -1 : 1
    const normal = { x: index < 2 ? sign : 0, y: index >= 2 && index < 4 ? sign : 0, z: index >= 4 ? sign : 0 }
    data.set(
      probe3D(
        settings.lightField,
        root,
        normal,
        typeof settings.lightKey === 'object'
          ? settings.lightKey
          : (settings.sun?.sunKey ?? settings.lightKey ?? settings.atmosphere.lightKey ?? ''),
      ),
      probeStart + index * floatsPerRow,
    )
  }
  return data
}
