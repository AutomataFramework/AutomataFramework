import { locator, projected, target, type Sample } from './projection.ts'
import { coveredSkin } from './layers.ts'
import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'

export const cloudSurface = attachment<Geometry, { atlasUV?: Float32Array; covered?: Uint8Array }>()
export { coveredSkin } from './layers.ts'

function sample(part: Geometry, index: number, atlasIndex = index): Sample {
  const cloud = cloudSurface.get(part)
  const offset = index * (cloud ? 16 : 11)
  const u = cloud ? cloud.atlasUV?.[2 * atlasIndex] : part.vertices[offset + 6]
  const v = cloud ? cloud.atlasUV?.[2 * atlasIndex + 1] : part.vertices[offset + 7]
  const region = part.regions?.[index] ?? 0
  const layer = cloud && !part.layer && region >= 17 && region <= 46 ? region - 16 : (part.layer ?? 0)
  return { vertices: part.vertices, offset, u: u ?? 0, v: v ?? 0, layer }
}
export function garmentSamples(parts: Geometry[], layerMask = 0xffffffff) {
  const groups = new Map<number, ReturnType<typeof target>[]>()
  const bounds = new Map<number, number[]>()
  for (const part of parts) {
    if (coveredSkin.get(part) || (part.layer && !(layerMask & (1 << part.layer)))) continue
    const cloud = cloudSurface.get(part)
    for (let i = 0; i < part.vertices.length / (cloud ? 16 : 11); i++) {
      const point = sample(part, i)
      const { layer, u, v } = point
      if (!layer || layer > 30 || cloud?.covered?.[i]) continue
      if (part.bodyRegions) {
        const box = bounds.get(layer) ?? [Infinity, Infinity, -Infinity, -Infinity]
        box[0] = Math.min(box[0]!, u)
        box[1] = Math.min(box[1]!, v)
        box[2] = Math.max(box[2]!, u)
        box[3] = Math.max(box[3]!, v)
        bounds.set(layer, box)
      }
      if (!cloud && i % 3) continue
      const group = groups.get(layer) ?? []
      group.push(target(point, !cloud))
      groups.set(layer, group)
    }
  }
  const find = new Map<number, ReturnType<typeof locator>>()
  function nearest(point: Sample, covered: number) {
    if (!find.has(covered)) {
      const points = covered ? (groups.get(covered) ?? []) : Array.from(groups.values()).flat()
      find.set(covered, locator(points))
    }
    return find.get(covered)!(target(point, !covered))
  }
  function mask({ u, v, layer }: Pick<Sample, 'u' | 'v' | 'layer'>) {
    const box = bounds.get(layer)
    if (!box) return [u, v]
    const [x, y, right, bottom] = box
    return [(u - x!) / (right! - x! || 1), (v - y!) / (bottom! - y! || 1)]
  }
  return { nearest, mask }
}
const records = attachment<
  Float32Array,
  { rows: Float32Array; layers: Set<number>; garment?: ReturnType<typeof garmentSamples> }
>()
export function surfaceRecords(part: Geometry, indices?: number[], garment?: ReturnType<typeof garmentSamples>) {
  const previous = records.get(part.vertices)
  if (previous && previous.garment === garment) return previous
  const cloud = cloudSurface.get(part)
  const count = part.vertices.length / (cloud ? 16 : 11)
  const rows = derived(part.vertices, new Float32Array(count * 8))
  const layers = new Set<number>()
  const skin = coveredSkin.get(part)
  let match: ReturnType<typeof target> | undefined
  for (let i = 0; i < count; i++) {
    const index = indices?.[i] ?? i
    const point = sample(part, i, index)
    const covered = cloud?.covered?.[index] ?? 0
    // Mesh corners are unshared. Keep one blocker and one UV chart across the triangle.
    if (covered || (skin && i % 3 === 0)) match = garment?.nearest(point, covered)
    else if (!skin) match = undefined
    const [u, v] = garment?.mask(match ? projected(point, match) : point) ?? [0, 0]
    const blocker = skin ? (match?.point.layer ?? point.layer) : covered
    const layer = skin ? 0 : point.layer
    layers.add(blocker || layer)
    rows.set([point.u, point.v, part.regions?.[i] ?? 0, layer, u!, v!, blocker!, 0], 8 * i)
  }
  const result = { rows, layers, ...(garment && { garment }) }
  records.set(part.vertices, result)
  return result
}
