import { insideLoop, type Point2D } from '../scene/sectors/loops.ts'
import type { Sector } from '../scene/sectors/sectors.ts'

export type Patch = Pick<Sector, 'loop2D' | 'floor' | 'floorSlope2D' | 'holes2D' | 'components'>

function hash(value: number) {
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
  return (value ^ (value >>> 16)) >>> 0
}
function unit(value: number) {
  return (hash(value) + 0.5) / 4294967296
}

// A rational rotation keeps the uploaded matrix independent of the host's trigonometry library.
function plant(rows: Float32Array, offset: number, key: number, x: number, y: number, z: number, sway: number) {
  const tangent = 2 * unit(key + 2) - 1
  const scale = 0.75 + unit(key + 3) * 0.5
  const factor = (key & 1 ? scale : -scale) / (1 + tangent * tangent)
  const cosine = (1 - tangent * tangent) * factor
  const sine = 2 * tangent * factor
  // The three spare pigment channels carry phase, flexibility and colour variation.
  rows.set(
    [
      cosine,
      0,
      sine,
      x,
      0,
      scale,
      0,
      y,
      -sine,
      0,
      cosine,
      z,
      unit(key + 4) * 6.2831853,
      sway,
      0.7 + unit(key + 5) * 0.5,
      65535, // Zero marks sky in the screen pass.
    ],
    offset,
  )
}

export function scatter(patch: Patch, limit: number) {
  const { loop2D, floor, holes2D, floorSlope2D = [0, 0] } = patch
  const plants = patch.components?.foliage3D
  if (!plants?.density || !limit) return new Float32Array()
  const { seed, density, sway } = plants
  const [originX, originZ] = loop2D[0]!
  const xs = loop2D.map(([x]) => x)
  const zs = loop2D.map(([, z]) => z)
  const left = Math.floor(Math.min(...xs)),
    back = Math.floor(Math.min(...zs))
  const width = Math.ceil(Math.max(...xs)) - left
  const cells = width * (Math.ceil(Math.max(...zs)) - back)
  if (!Number.isSafeInteger(cells)) throw RangeError('Sector exceeds the foliage grid.')
  const rows = new Float32Array(Math.min(limit, cells * Math.ceil(density)) * 16)
  let offset = 0
  // Visit one candidate per cell per round so a lower cap thins the whole patch.
  for (let index = 0; index < density; index++) {
    const stride = Math.max(1, Math.floor(cells / (limit - offset / 16)))
    for (let start = 0; start < stride; start++) {
      for (let cell = start; cell < cells; cell += stride) {
        const cellX = left + (cell % width),
          cellZ = back + Math.floor(cell / width)
        const key = hash(hash(hash(seed ^ cellX) ^ cellZ) ^ index)
        if (index + unit(key + 6) >= density) continue
        const x = cellX + unit(key),
          z = cellZ + unit(key + 1)
        const point: Point2D = [x, z]
        if (!insideLoop(loop2D, point) || holes2D?.some((hole) => insideLoop(hole, point))) continue
        const y = floor + (x - originX) * floorSlope2D[0] + (z - originZ) * floorSlope2D[1]
        plant(rows, offset, key, x, y, z, sway)
        offset += 16
        if (offset === rows.length) return rows
      }
    }
  }
  return rows.slice(0, offset)
}
