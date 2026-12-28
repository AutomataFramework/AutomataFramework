import { cloudSurface } from '../parts/surface.ts'
import { visibility } from '../parts/mask.ts'
import { keepSlot } from '../parts/buffers.ts'
import { Vector3 } from 'three/webgpu'
import type { Geometry } from '../../geometry/batches.ts'
import { attachment } from '../../geometry/attachment.ts'
import { derived } from '../../geometry/lifetime.ts'
import { mergeCells } from './moments.ts'
import { selectRows, splatIndices } from './rows.ts'
import { splitSplats } from './split.ts'

/** Exact rest-space nearest neighbours. Prune the opposite half when its splitting plane is too far away. */
export function spacing(vertices: Float32Array, indices: number[]) {
  if (indices.length < 2) return 0
  const order = new Int32Array(indices)
  const leafSize = 12
  const at = (point: number, axis: number) => vertices[point * 16 + axis]!
  function build(begin: number, end: number, axis: number) {
    if (end - begin <= leafSize) return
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
  // Query in tree order so nearby points reuse the same branches and contiguous leaves.
  const positions = new Float32Array(order.length * 3)
  for (let i = 0; i < order.length; i++)
    for (let axis = 0; axis < 3; axis++) positions[3 * i + axis] = at(order[i]!, axis)
  const distances = new Float64Array(order.length)
  const depth = Math.ceil(Math.log2(order.length))
  const pending = new Int32Array(depth * 3)
  const gaps = new Float64Array(depth)
  for (let point = 0; point < order.length; point++) {
    const x = positions[3 * point]!,
      y = positions[3 * point + 1]!,
      z = positions[3 * point + 2]!
    let best = Infinity,
      begin = 0,
      end = order.length,
      axis = 0,
      count = 0
    while (true) {
      while (end - begin > leafSize) {
        const middle = (begin + end) >>> 1
        const dx = x - positions[3 * middle]!,
          dy = y - positions[3 * middle + 1]!,
          dz = z - positions[3 * middle + 2]!
        if (middle !== point) best = Math.min(best, dx * dx + dy * dy + dz * dz)
        const gap = axis === 0 ? dx : axis === 1 ? dy : dz
        axis = (axis + 1) % 3
        if (gap * gap < best) {
          pending[3 * count] = gap < 0 ? middle + 1 : begin
          pending[3 * count + 1] = gap < 0 ? end : middle
          pending[3 * count + 2] = axis
          gaps[count++] = gap * gap
        }
        if (gap < 0) end = middle
        else begin = middle + 1
      }
      for (let i = begin; i < end; i++) {
        if (i === point) continue
        const dx = x - positions[3 * i]!,
          dy = y - positions[3 * i + 1]!,
          dz = z - positions[3 * i + 2]!
        best = Math.min(best, dx * dx + dy * dy + dz * dz)
      }
      while (count && gaps[count - 1]! >= best) count--
      if (!count) break
      count--
      begin = pending[3 * count]!
      end = pending[3 * count + 1]!
      axis = pending[3 * count + 2]!
    }
    distances[point] = Math.sqrt(best)
  }
  distances.sort()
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
  const head = new Int32Array(indices.length)
  const tail = new Int32Array(indices.length)
  const next = new Int32Array(indices.length)
  const table = new Int32Array(2 ** Math.ceil(Math.log2(2 * indices.length)))
  const mask = table.length - 1
  function filter(size: number) {
    if (!size) return full
    table.fill(-1)
    next.fill(-1)
    let count = 0
    for (let row = 0; row < indices.length; row++) {
      const offset = 16 * indices[row]!
      const x = Math.floor(vertices[offset]! / size)
      const y = Math.floor(vertices[offset + 1]! / size)
      const z = Math.floor(vertices[offset + 2]! / size)
      // Hashes only locate candidates. Compare all three coordinates, including values outside Int32.
      let slot = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask
      while (table[slot] !== -1) {
        const first = 16 * indices[head[table[slot]!]!]!
        if (
          Math.floor(vertices[first]! / size) === x &&
          Math.floor(vertices[first + 1]! / size) === y &&
          Math.floor(vertices[first + 2]! / size) === z
        )
          break
        slot = (slot + 1) & mask
      }
      // Number cells on first encounter and append members in input order for reproducible sums.
      let cell = table[slot]!
      if (cell === -1) {
        table[slot] = cell = count++
        head[cell] = row
      } else next[tail[cell]!] = row
      tail[cell] = row
    }
    if (count === indices.length) return full
    const level: Geometry = Object.create(source)
    level.vertices = derived(vertices, new Float32Array(count * 16))
    if (skin) level.skin = derived(vertices, new Float32Array(count * 8))
    if (source.regions) level.regions = new Uint8Array(count).fill(region)
    splatIndices.set(level, mergeCells(source, level, indices, head.subarray(0, count), next))
    return level
  }
  const levels = [full, filter(2 * step), filter(4 * step)]
  return { region, minimum, maximum, centre, levels }
}

export function splatLevels(source: Geometry) {
  const shown = visibility.get(source)?.bytes
  const covered = cloudSurface.get(source)?.covered
  const groups = new Map<number, number[]>()
  for (let i = 0; i < source.vertices.length / 16; i++) {
    if (shown?.[i] === 0) continue
    const region = (source.regions?.[i] ?? 0) + 256 * (covered?.[i] ?? 0)
    const group = groups.get(region)
    if (group) group.push(i)
    else groups.set(region, [i])
  }
  return Array.from(groups, ([key, indices]) => ({ ...regionLevels(source, indices, key & 255), covered: key >>> 8 }))
}

function prepareRegion(source: Geometry, { levels, ...bounds }: ReturnType<typeof splatLevels>[number]) {
  const slot = bounds.region + '/' + bounds.covered
  const rows: Geometry[] = []
  let count = 0
  const parts = levels.map((level, index) => {
    if (index && level === levels[0]) return
    const { solid, clear } = splitSplats(level)
    if (solid) keepSlot(source, solid, slot + '/' + index)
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
  keepSlot(source, clear, slot + '/clear')
  clear.vertices = pack(16, 'vertices')
  if (source.skin) clear.skin = pack(8, 'skin')
  const original = rows.flatMap((row) => splatIndices.get(row)!)
  if (source.regions) clear.regions = new Uint8Array(count).fill(bounds.region)
  splatIndices.set(clear, original)
  const full = cloudSurface.get(source)?.covered ? levels[0] : undefined
  if (full) keepSlot(source, full, slot + '/full')
  return { ...bounds, full, clear, levels: parts.map((part) => part ?? parts[0]!) }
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
