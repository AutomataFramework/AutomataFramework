import { Vector3, type InstancedBufferAttribute } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'
import { splatSolidOpacity } from '../../shaders/splat/constants.ts'

export const splatIndices = attachment<Geometry, number[]>()
export const translucent = attachment<Batch, { order?: InstancedBufferAttribute }>()
export const split = attachment<Geometry, { solid?: Geometry; clear: Geometry; centre: Vector3 }>()
const cutoff = Math.fround(splatSolidOpacity)

// Half coverage lies at squared local radius 0.75. Translucent splats use the entire falloff.
export function splatRadius(batch: Batch, solidExtent = 1) {
  return translucent.get(batch) ? 1 : solidExtent / Math.sqrt(0.75)
}

export function selectRows(data: Float32Array, indices: number[], width: number) {
  const rows = derived(data, new Float32Array(indices.length * width))
  for (const [index, source] of indices.entries())
    rows.set(data.subarray(source * width, source * width + width), index * width)
  return rows
}

/** Preserve the original part for editing and derive both draws from its lifetime. */
export function splitSplats(source: Geometry) {
  const { vertices, skin } = source
  const solid: number[] = []
  const clear: number[] = []
  const centre = new Vector3()
  for (let row = 0; row < vertices.length; row += 16) {
    if (vertices[row + 15]! >= cutoff) solid.push(row / 16)
    else {
      clear.push(row / 16)
      centre.x += vertices[row]!
      centre.y += vertices[row + 1]!
      centre.z += vertices[row + 2]!
    }
  }
  function part(indices: number[]) {
    const geometry: Geometry = Object.create(source)
    geometry.vertices = selectRows(vertices, indices, 16)
    if (skin) geometry.skin = derived(vertices, selectRows(skin, indices, 8))
    splatIndices.set(geometry, indices)
    return geometry
  }
  if (clear.length)
    split.set(source, {
      ...(solid.length && { solid: part(solid) }),
      clear: solid.length ? part(clear) : source,
      centre: centre.divideScalar(clear.length),
    })
  else split.delete(source)
  return source
}
