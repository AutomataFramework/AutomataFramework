import type { InstancedBufferAttribute } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'
import { selectRows, splatIndices } from './rows.ts'
import { splatSolidOpacity } from '../../shaders/splat/constants.ts'

export const transition = attachment<Batch, number[]>()
export function splatTransition(batch: Batch) {
  return transition.get(batch) ?? [1, 0, 1, 0]
}
export const translucent = attachment<Batch, { order?: InstancedBufferAttribute; count?: number; span?: object }>()
const cutoff = Math.fround(splatSolidOpacity)

// Half coverage lies at squared local radius 0.75. Translucent splats use the entire falloff.
export function splatRadius(batch: Batch, solidExtent = 1) {
  return translucent.get(batch) ? 1 : solidExtent / Math.sqrt(0.75)
}

/** Preserve the original part for editing and derive both draws from its lifetime. */
export function splitSplats(source: Geometry) {
  const { vertices, skin } = source
  const solid: number[] = []
  const clear: number[] = []
  for (let row = 0; row < vertices.length; row += 16) {
    if (vertices[row + 15]! >= cutoff) solid.push(row / 16)
    else clear.push(row / 16)
  }
  function part(indices: number[]) {
    const geometry: Geometry = Object.create(source)
    geometry.vertices = selectRows(vertices, indices, 16)
    if (skin) geometry.skin = derived(vertices, selectRows(skin, indices, 8))
    const original = splatIndices.get(source)
    splatIndices.set(geometry, original ? indices.map((index) => original[index]!) : indices)
    if (source.regions) geometry.regions = Uint8Array.from(indices, (index) => source.regions![index]!)
    return geometry
  }
  if (!clear.length) return { solid: source }
  if (!solid.length) return { clear: source }
  return { solid: part(solid), clear: part(clear) }
}
