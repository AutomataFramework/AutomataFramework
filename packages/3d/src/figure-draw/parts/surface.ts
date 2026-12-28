import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { derived } from '../../geometry/lifetime.ts'

export const cloudSurface = attachment<Geometry, { atlasUV?: Float32Array; covered?: Uint8Array }>()
export const coveredSkin = attachment<Geometry, boolean>()

type Sample = { part: Geometry; offset: number; u: number; v: number; layer: number }
function sample(part: Geometry, index: number, atlasIndex = index): Sample {
  const cloud = cloudSurface.get(part)
  const offset = index * (cloud ? 16 : 11)
  const u = cloud ? cloud.atlasUV?.[2 * atlasIndex] : part.vertices[offset + 6]
  const v = cloud ? cloud.atlasUV?.[2 * atlasIndex + 1] : part.vertices[offset + 7]
  const region = part.regions?.[index] ?? 0
  const layer = cloud && !part.layer && region >= 17 && region <= 46 ? region - 16 : (part.layer ?? 0)
  return { part, offset, u: u ?? 0, v: v ?? 0, layer }
}
function coordinate(point: Sample, axis: number) {
  return point.part.vertices[point.offset + axis]!
}
// A lining and its garment occupy different atlas islands. Project the tear onto
// the closest garment sample in the rest pose, before either part moves.
function locator(points: Sample[]) {
  function split(start: number, end: number, axis: number) {
    if (end - start <= 1) return
    const ordered = points.slice(start, end).toSorted((a, b) => coordinate(a, axis) - coordinate(b, axis))
    for (let i = start; i < end; i++) points[i] = ordered[i - start]!
    const middle = (start + end) >>> 1
    split(start, middle, (axis + 1) % 3)
    split(middle + 1, end, (axis + 1) % 3)
  }
  split(0, points.length, 0)
  return (origin: Sample) => {
    let best: Sample | undefined
    let distance = Infinity
    const delta = (point: Sample, axis: number) => coordinate(point, axis) - coordinate(origin, axis)
    function visit(start: number, end: number, axis: number) {
      if (start >= end) return
      const middle = (start + end) >>> 1
      const point = points[middle]!
      const squared = delta(point, 0) ** 2 + delta(point, 1) ** 2 + delta(point, 2) ** 2
      if (squared < distance) {
        best = point
        distance = squared
      }
      const gap = delta(point, axis)
      const next = (axis + 1) % 3
      if (gap > 0) visit(start, middle, next)
      else visit(middle + 1, end, next)
      if (gap * gap >= distance) return
      if (gap > 0) visit(middle + 1, end, next)
      else visit(start, middle, next)
    }
    visit(0, points.length, 0)
    return best
  }
}
export function garmentSamples(parts: Geometry[], layerMask = 0xffffffff) {
  const groups = new Map<number, Sample[]>()
  const all: Sample[] = []
  for (const part of parts) {
    if (coveredSkin.get(part) || (part.layer && !(layerMask & (1 << part.layer)))) continue
    const cloud = cloudSurface.get(part)
    for (let i = 0; i < part.vertices.length / (cloud ? 16 : 11); i++) {
      const point = sample(part, i)
      if (!point.layer || point.layer > 30 || cloud?.covered?.[i]) continue
      const group = groups.get(point.layer) ?? []
      group.push(point)
      groups.set(point.layer, group)
      all.push(point)
    }
  }
  const find = new Map<number, ReturnType<typeof locator>>()
  const bounds = new Map<number, number[]>()
  for (const [layer, points] of groups) {
    let left = 1,
      top = 1,
      right = 0,
      bottom = 0
    for (const { u, v } of points) {
      left = Math.min(left, u)
      top = Math.min(top, v)
      right = Math.max(right, u)
      bottom = Math.max(bottom, v)
    }
    if (points[0]!.part.bodyRegions) bounds.set(layer, [left, top, right - left, bottom - top])
  }
  return (point: Sample, covered: number) => {
    const skin = coveredSkin.get(point.part)
    const layer = skin ? 0 : covered
    if (covered || skin) {
      if (!find.has(layer)) find.set(layer, locator(layer ? (groups.get(layer) ?? []) : all))
      point = find.get(layer)!(point) ?? point
    }
    const [x, y, width, height] = bounds.get(point.layer) ?? []
    return [(point.u - (x ?? 0)) / (width || 1), (point.v - (y ?? 0)) / (height || 1), skin ? point.layer : covered]
  }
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
  for (let i = 0; i < count; i++) {
    const index = indices?.[i] ?? i
    const point = sample(part, i, index)
    const covered = cloud?.covered?.[index] ?? 0
    const [u, v, blocker] = garment?.(point, covered) ?? [0, 0, covered]
    const layer = coveredSkin.get(part) ? 0 : point.layer
    layers.add(blocker || layer)
    rows.set([point.u, point.v, part.regions?.[i] ?? 0, layer, u!, v!, blocker!, 0], 8 * i)
  }
  const result = { rows, layers, ...(garment && { garment }) }
  records.set(part.vertices, result)
  return result
}
