import { Vector3 } from 'three/webgpu'
import type { Geometry } from '../../geometry/batches.ts'
import { attachment } from '../../geometry/attachment.ts'
import { derived } from '../../geometry/lifetime.ts'
import { mergeCell } from './moments.ts'
import { selectRows, splatIndices } from './rows.ts'
import { splitSplats } from './split.ts'

/** Exact rest-space nearest neighbours. Prune the opposite half when its splitting plane is too far away. */
export function spacing(vertices: Float32Array, indices: number[]) {
  if (indices.length < 2) return 0
  const order = indices.slice()
  const at = (point: number, axis: number) => vertices[point * 16 + axis]!
  function build(begin: number, end: number, axis: number) {
    if (end - begin < 2) return
    const middle = (begin + end) >>> 1
    // Partition around the median without sorting or copying each subtree.
    let left = begin,
      right = end - 1
    while (left < right) {
      const pivot = at(order[(left + right) >>> 1]!, axis)
      let low = left,
        high = right
      while (low <= high) {
        while (at(order[low]!, axis) < pivot) low++
        while (at(order[high]!, axis) > pivot) high--
        if (low <= high) {
          const value = order[low]!
          order[low++] = order[high]!
          order[high--] = value
        }
      }
      if (middle <= high) right = high
      else if (middle >= low) left = low
      else break
    }
    build(begin, middle, (axis + 1) % 3)
    build(middle + 1, end, (axis + 1) % 3)
  }
  build(0, order.length, 0)
  const distances = indices
    .map((point) => {
      let best = Infinity
      function visit(begin: number, end: number, axis: number) {
        if (begin >= end || best === 0) return
        const middle = (begin + end) >>> 1
        const other = order[middle]!
        const delta = (i: number) => at(point, i) - at(other, i)
        if (point !== other) best = Math.min(best, delta(0) ** 2 + delta(1) ** 2 + delta(2) ** 2)
        const gap = delta(axis)
        const next = (axis + 1) % 3
        if (gap < 0) visit(begin, middle, next)
        else visit(middle + 1, end, next)
        if (gap * gap < best) {
          if (gap < 0) visit(middle + 1, end, next)
          else visit(begin, middle, next)
        }
      }
      visit(0, order.length, 0)
      return Math.sqrt(best)
    })
    .toSorted((a, b) => a - b)
  return (distances[(distances.length - 1) >>> 1]! + distances[distances.length >>> 1]!) / 2
}

function regionLevels(source: Geometry, indices: number[], region: number) {
  const { vertices, skin } = source
  const step = spacing(vertices, indices)
  const minimum = new Vector3(Infinity, Infinity, Infinity)
  const maximum = minimum.clone().negate()
  for (const point of indices) {
    for (let axis = 0; axis < 3; axis++) {
      const i = 16 * point + axis
      const radius = Math.sqrt(vertices[i + 3]! ** 2 + vertices[i + 6]! ** 2 + vertices[i + 9]! ** 2)
      minimum.setComponent(axis, Math.min(minimum.getComponent(axis), vertices[i]! - radius))
      maximum.setComponent(axis, Math.max(maximum.getComponent(axis), vertices[i]! + radius))
    }
  }
  const centre = minimum.clone().lerp(maximum, 0.5)
  const full: Geometry = Object.create(source)
  if (indices.length !== vertices.length / 16) {
    full.vertices = selectRows(vertices, indices, 16)
    if (skin) full.skin = derived(vertices, selectRows(skin, indices, 8))
    full.regions = new Uint8Array(indices.length).fill(region)
  }
  splatIndices.set(full, indices)
  function filter(size: number) {
    if (!size) return full
    const cells = new Map<string, number[]>()
    for (const point of indices) {
      const cell = (axis: number) => Math.floor(vertices[point * 16 + axis]! / size)
      const key = cell(0) + ',' + cell(1) + ',' + cell(2)
      const group = cells.get(key)
      if (group) group.push(point)
      else cells.set(key, [point])
    }
    if (cells.size === indices.length) return full
    const level: Geometry = Object.create(source)
    level.vertices = derived(vertices, new Float32Array(cells.size * 16))
    if (skin) level.skin = derived(vertices, new Float32Array(cells.size * 8))
    if (source.regions) level.regions = new Uint8Array(cells.size).fill(region)
    splatIndices.set(
      level,
      Array.from(cells.values(), (members, i) => mergeCell(source, members, level, i)),
    )
    return level
  }
  const levels = [full, filter(2 * step), filter(4 * step)]
  return { minimum, maximum, centre, levels }
}

export function splatLevels(source: Geometry) {
  const groups = new Map<number, number[]>()
  for (let i = 0; i < source.vertices.length / 16; i++) {
    const region = source.regions?.[i] ?? 0
    const group = groups.get(region)
    if (group) group.push(i)
    else groups.set(region, [i])
  }
  return Array.from(groups, ([region, indices]) => regionLevels(source, indices, region))
}

function prepareRegion(source: Geometry, { levels, ...bounds }: ReturnType<typeof regionLevels>) {
  const rows: Geometry[] = []
  let count = 0
  const parts = levels.map((level, index) => {
    if (index && level === levels[0]) return
    const { solid, clear } = splitSplats(level)
    const start = count
    if (clear) {
      rows.push(clear)
      count += clear.vertices.length / 16
    }
    return { solid, start, count: count - start }
  })
  const clear: Geometry = Object.create(source)
  function pack(width: number, key: 'skin' | 'vertices') {
    const result = derived(source.vertices, new Float32Array(count * width))
    let offset = 0
    for (const row of rows) {
      result.set(row[key]!, offset)
      offset += row[key]!.length
    }
    return result
  }
  clear.vertices = pack(16, 'vertices')
  if (source.skin) clear.skin = pack(8, 'skin')
  splatIndices.set(
    clear,
    rows.flatMap((row) => splatIndices.get(row)!),
  )
  return { ...bounds, clear, levels: parts.map((part) => part ?? parts[0]!) }
}

export const preparedLevels = attachment<Geometry, ReturnType<typeof prepareRegion>[]>()
const storage = attachment<Geometry, number>()
export const filteredBytes = (source: Geometry) => storage.get(source) ?? 0

export function prepareSplats(source: Geometry) {
  const regions = splatLevels(source)
  let bytes = 0
  for (const { levels } of regions) {
    const distinct = new Set(levels)
    distinct.delete(levels[0]!)
    for (const level of distinct)
      bytes += level.vertices.byteLength + (level.skin?.byteLength ?? 0) + (level.regions?.byteLength ?? 0)
  }
  storage.set(source, bytes)
  preparedLevels.set(
    source,
    regions.map((region) => prepareRegion(source, region)),
  )
  return source
}
