import { clamp } from '@automataframework/core'
import type { BuiltMesh } from '@automataframework/3d/scene'
import { vertex3D, type Occlusion } from '../light/occlusion.ts'
import { probeTracer } from '../light/trace.ts'
import { writePng } from '../pictures/png.ts'

type Settings = Parameters<typeof probeTracer>[1]
const size = 2048
function bounds(mesh: BuiltMesh) {
  let left = size,
    top = size,
    right = 0,
    bottom = 0
  for (let i = 0; i < mesh.lightmapUV.length; i += 2) {
    const x = mesh.lightmapUV[i]! * size,
      y = mesh.lightmapUV[i + 1]! * size
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  return { mesh, left: Math.round(left), top: Math.round(top), right: Math.ceil(right), bottom: Math.ceil(bottom) }
}
function channel(value: number, multiplier: number) {
  return Math.min(255, Math.round((value * 255 * 255) / (8 * multiplier)))
}
function rgbm(rgb: Float64Array) {
  const multiplier = clamp(Math.ceil((Math.max(rgb[0]!, rgb[1]!, rgb[2]!) * 255) / 8), 1, 255)
  return (
    channel(rgb[0]!, multiplier) |
    (channel(rgb[1]!, multiplier) << 8) |
    (channel(rgb[2]!, multiplier) << 16) |
    (multiplier << 24)
  )
}

function paint(
  chart: ReturnType<typeof bounds>,
  pixels: Uint32Array,
  width: number,
  cast: Occlusion,
  config: Settings,
) {
  const { mesh, left, top, right, bottom } = chart
  const key = config.sunKeys.find((item) => item.name === 'day') ?? config.sunKeys[0]!
  const uv = mesh.lightmapUV,
    positions = mesh.positions
  const normal = vertex3D(mesh.normals, 0)
  const step = config.samples <= 4 ? 12 : 1
  if (step > 1) config = { ...config, samples: 8 }
  const trace = probeTracer(cast, config, key, normal)
  const point = { x: 0, y: 0, z: 0 }
  let start = 0
  function coordinate(j: number, a: number, b: number) {
    return positions[j]! * (1 - a - b) + a * positions[j + 3]! + b * positions[j + 6]!
  }
  function sample(a: number, b: number, index: number) {
    point.x = coordinate(start, a, b) + normal.x * 1e-5
    point.y = coordinate(start + 1, a, b) + normal.y * 1e-5
    point.z = coordinate(start + 2, a, b) + normal.z * 1e-5
    return rgbm(trace(point, index))
  }
  const samples = new Map<number, number>()
  for (let i = 0; i < uv.length; i += 6) {
    const u = uv[i]! * size,
      v = uv[i + 1]! * size
    const ax = uv[i + 2]! * size - u,
      ay = uv[i + 3]! * size - v
    const bx = uv[i + 4]! * size - u,
      by = uv[i + 5]! * size - v
    const determinant = ax * by - ay * bx
    if (!determinant) continue
    start = (i / 2) * 3
    const x0 = Math.floor(u + Math.min(0, ax, bx)),
      x1 = Math.ceil(u + Math.max(0, ax, bx))
    const y0 = Math.floor(v + Math.min(0, ay, by)),
      y1 = Math.ceil(v + Math.max(0, ay, by))
    let covered = false
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const dx = x + 0.5 - u,
          dy = y + 0.5 - v
        const a = (dx * by - dy * bx) / determinant,
          b = (dy * ax - dx * ay) / determinant
        if (a < 0 || b < 0 || a + b > 1) continue
        const slot = y * width + x
        if (step === 1) pixels[slot] = sample(a, b, slot)
        else {
          const cell = Math.floor((y - top) / step) * width + Math.floor((x - left) / step)
          if (!samples.has(cell)) samples.set(cell, sample(a, b, slot))
          pixels[slot] = samples.get(cell)!
        }
        covered = true
      }
    if (!covered) {
      const slot = Math.floor(v + (ay + by) / 3) * width + Math.floor(u + (ax + bx) / 3)
      pixels[slot] = sample(1 / 3, 1 / 3, slot)
    }
  }
  if (step > 1) smooth(chart, pixels, width, step)
  // Each pass reads only the previous ring, including diagonal neighbours.
  for (let ring = 1; ring <= 2; ring++) {
    const fill: number[] = []
    for (let y = top - ring; y < bottom + ring; y++)
      for (let x = left - ring; x < right + ring; x++) {
        const slot = y * width + x
        if (pixels[slot]) continue
        const sourceX = clamp(x, left - ring + 1, right + ring - 2)
        const sourceY = clamp(y, top - ring + 1, bottom + ring - 2)
        const nearest = pixels[sourceY * width + sourceX]
        if (nearest) {
          fill.push(slot, nearest)
          continue
        }
        find: for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (
              x + dx <= left - ring ||
              x + dx >= right + ring - 1 ||
              y + dy <= top - ring ||
              y + dy >= bottom + ring - 1
            )
              continue
            const pixel = pixels[slot + dy * width + dx]
            if (pixel) {
              fill.push(slot, pixel)
              break find
            }
          }
      }
    for (let i = 0; i < fill.length; i += 2) pixels[fill[i]!] = fill[i + 1]!
  }
}
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value)
  return bytes
}
export function layout(meshes: readonly BuiltMesh[]) {
  const groups = Map.groupBy(
    meshes.filter((mesh) => mesh.lightmapRegion),
    (mesh) => mesh.lightmapRegion!,
  )
  return [...groups].map(([region, group]) => {
    const charts = group.map(bounds)
    // Omit unused rows and columns. UVs retain the packer's 2048-unit coordinate system.
    const width = Math.max(...charts.map((chart) => chart.right)) + 2,
      height = Math.max(...charts.map((chart) => chart.bottom)) + 2
    return { region, width, height, charts }
  })
}
type Layout = ReturnType<typeof layout>
export function bakeAtlases(regions: Layout, cast: Occlusion, config: Settings) {
  return regions.map(({ width, height, charts }) => {
    const pixels = new Uint32Array(width * height)
    for (const chart of charts) paint(chart, pixels, width, cast, config)
    return new Uint8Array(pixels.buffer)
  })
}
export function encodeLight(fields: Uint8Array, regions: Layout, atlases: Uint8Array[]) {
  const chunks = [fields, word(regions.length)]
  for (const [index, { region, width, height }] of regions.entries()) {
    const png = writePng({ width, height, pixels: atlases[index]! }, true)
    const name = Buffer.from(region)
    chunks.push(word(name.length), name, word(png.length), png)
  }
  return new Uint8Array(Buffer.concat(chunks))
}

// Filter linear radiance within each chart before extending its edge colours.
function smooth(
  { left, top, right, bottom }: ReturnType<typeof bounds>,
  pixels: Uint32Array,
  width: number,
  radius: number,
) {
  const line = new Uint32Array(Math.max(bottom - top, right - left))
  function filter(start: number, step: number, count: number) {
    const sum = new Float64Array(3),
      average = new Float64Array(3)
    let weight = 0
    function add(i: number, sign: number) {
      if (i < 0 || i >= count) return
      const pixel = pixels[start + i * step]!
      if (!pixel) return
      weight += sign
      for (let c = 0; c < 3; c++) sum[c]! += sign * ((pixel >>> (c * 8)) & 255) * (pixel >>> 24)
    }
    for (let i = 0; i < radius; i++) add(i, 1)
    for (let i = 0; i < count; i++) {
      add(i + radius, 1)
      add(i - radius - 1, -1)
      for (let c = 0; c < 3; c++) average[c] = (8 * sum[c]!) / (255 * 255 * weight)
      line[i] = pixels[start + i * step] ? rgbm(average) : 0
    }
    for (let i = 0; i < count; i++) pixels[start + i * step] = line[i]!
  }
  for (let y = top; y < bottom; y++) filter(y * width + left, 1, right - left)
  for (let x = left; x < right; x++) filter(top * width + x, width, bottom - top)
}
