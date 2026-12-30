import { clamp } from '@automataframework/core'
import { derived } from './lifetime.ts'
import { attachment } from './attachment.ts'
import type { Geometry } from './batches.ts'

type Vertices = Geometry['vertices']
export const paintedVertices = attachment<Float32Array, Uint8Array>()
const imported = attachment<Vertices, { colours: number[]; indices: number[]; width: number; factor: number[] }>()
const untinted = attachment<Geometry, Geometry>()
const illuminated = attachment<Geometry, Geometry>()

export function rememberColours(
  vertices: Vertices,
  colours: number[],
  indices: number[],
  count: number,
  factor: number[],
) {
  if (colours.length) imported.set(vertices, { colours, indices, width: colours.length / count, factor })
}

export function withoutTint(source: Geometry, paint: boolean) {
  const raw = imported.get(source.vertices)
  if (!raw) return source
  const cache = paint ? illuminated : untinted
  let geometry = cache.get(source)
  if (!geometry) {
    const vertices = derived(source.vertices, source.vertices.slice())
    for (let start = 8; start < vertices.length; start += 11)
      for (let channel = 0; channel < 3; channel++) vertices[start + channel] = raw.factor[channel]!
    geometry = Object.create(source, { vertices: { value: vertices, enumerable: true } }) as Geometry
    cache.set(source, geometry)
  }
  if (paint && !paintedVertices.get(geometry.vertices)) {
    const bytes = new Uint8Array(raw.indices.length * 3)
    for (const [corner, index] of raw.indices.entries())
      for (let channel = 0; channel < 3; channel++)
        bytes[corner * 3 + channel] = Math.round(clamp(raw.colours[index * raw.width + channel]! * 255, 0, 255))
    paintedVertices.set(geometry.vertices, bytes)
  }
  return geometry
}
