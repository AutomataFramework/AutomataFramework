// The ridge: a cliff cut open like a cake, a tiled edge, grass that hangs over it, and paving to run on.
import type { BuiltMesh } from '@automataframework/3d'
import { clamp } from '@automataframework/core'
import { place3D } from '../course.ts'
import { type Block, bankAt, blocks, hillAt, hillsBack, hillsFront, noise, topAt } from './ground.ts'
import { type Point, sheet } from './mesh.ts'
import { smooth } from './paint.ts'

export const lip = 1.75
const friezeHigh = 1.1
const deep = 26
/** How far the cliff stands out or in: hard beds make ledges, and buttresses stand between bays. */
function carve(x: number, down: number) {
  const bay = Math.sin(x / 2.7 + noise(x / 11, 3, 4) * 2.4)
  const buttress = smooth(-0.35, 0.5, bay) * (1.1 + noise(x / 17, 1, 6) * 0.5)
  const ledge = noise(noise(x / 14, 0, 8) * 0.5, down / 1.15, 12)
  const rough = noise(x / 0.9, down / 0.8, 14) * 0.16
  return (
    (buttress - 1.25 + smooth(-0.15, 0.25, ledge) * 0.55 + rough) * smooth(0, 1.4, down) - smooth(4, deep, down) * -1.2
  )
}
const rowDepths = Array.from({ length: 31 }, (_, row) => deep * (row / 30) ** 1.25)

function front(block: Block, from: number, to: number): BuiltMesh[] {
  const columns = Math.max(2, Math.round((to - from) / 0.6))
  const across = (column: number) => from + ((to - from) * column) / columns
  const cliff = sheet('clay', columns, 30, (column, row): Point => {
    const x = across(column)
    const down = row < 0 ? deep + 1 : row > 30 ? -0.2 : rowDepths[30 - row]!
    const out = carve(x, down)
    return {
      at: place3D(x, topAt(block, x) - friezeHigh - 0.2 - down, lip - 0.12 + out),
      u: x / 24,
      v: 1 - down / deep,
      sky: clamp(0.5 + out * 0.26 - down * 0.012, 0.08, 0.85),
    }
  })
  const tiles = sheet('frieze', columns, 1, (column, row): Point => {
    const x = across(column)
    return {
      at: place3D(x, topAt(block, x) - friezeHigh * (1 - row) - 0.04, lip),
      u: x / friezeHigh / 2,
      v: 0.02 + row * 0.48,
      sky: 0.8,
    }
  })
  // A rounded moulding carries the tiles.
  const sill = sheet('flags', columns, 5, (column, row): Point => {
    const x = across(column)
    const turn = (row / 5) * Math.PI
    return {
      at: place3D(x, topAt(block, x) - friezeHigh - 0.14 - Math.cos(turn) * 0.14, lip - 0.1 + Math.sin(turn) * 0.32),
      u: x / 3,
      v: 0.05 + row * 0.03,
      sky: 0.35 + row * 0.09,
    }
  })
  const hanging = sheet('decal-fringe', columns, 3, (column, row): Point => {
    const x = across(column)
    const share = row / 3
    return {
      at: place3D(x, topAt(block, x) + 0.1 - (1 - share) ** 1.5 * 0.56, lip - 0.12 + (1 - share) ** 0.5 * 0.24),
      u: x / 2.2,
      v: 0.02 + share * 0.96,
      sky: 0.95,
      normal: { x: 0, y: 0.75, z: 0.66 },
    }
  })
  const depths = [lip, 1.2, 0.6, 0, -1.6, -3.5, -5.5, -8, -11, -14, -17, -20.5, hillsFront - 1]
  const lawn = sheet('lawn', columns, depths.length - 1, (column, row): Point => {
    const x = across(column)
    const z = row < 0 ? lip + 0.2 : (depths[row] ?? hillsFront - 3)
    return { at: place3D(x, bankAt(block, x, z) + 0.05, z), u: x / 7, v: -z / 7, sky: 1 }
  })
  const walk = sheet('flags', columns, 2, (column, row): Point => {
    const x = across(column)
    const edge = 1.35 + noise(x / 1.3, row, 31) * 0.16
    return {
      at: place3D(x, topAt(block, x) + (row === 1 ? 0.11 : 0.06), edge * (1 - row)),
      u: x / 3.2,
      v: 0.02 + row * 0.42,
      sky: 1,
      normal: { x: 0, y: 1, z: 0 },
    }
  })
  return [cliff, tiles, sill, hanging, lawn, walk]
}

/** The end of a block, seen across a gap: the same tiles, moulding and turf as its front, over a cliff that joins it. */
function cap(block: Block, x: number, side: 1 | -1): BuiltMesh[] {
  const columns = 24
  const deepest = 26
  const zAt = (column: number) => {
    const share = clamp(column / columns, 0, 1)
    return lip - deepest * (side > 0 ? share : 1 - share)
  }
  const top = (z: number) => bankAt(block, x, z)
  const cliff = sheet('clay', columns, 24, (column, row): Point => {
    const z = zAt(column)
    const down = Math.max((1 - row / 24) * deep, 0)
    // At the corner it stands out exactly as far as the front does.
    const corner = smooth(lip - 2.5, lip, z)
    const out = carve(x, down) * corner + carve(z * 1.3 + x, down) * (1 - corner)
    return {
      at: place3D(x + side * Math.max(out, -0.6) * 0.6, top(z) - friezeHigh - 0.2 - down, z + carve(x, down) * corner),
      u: z / 24,
      v: 1 - down / deep,
      sky: clamp(0.85 - down * 0.014, 0.1, 1),
      glow: clamp(0.8 - down * 0.02, 0.1, 1),
    }
  })
  const band = (
    material: string,
    rows: number,
    place: (row: number) => readonly [out: number, down: number],
    v: (row: number) => number,
    size: number,
  ) =>
    sheet(material, columns, rows, (column, row): Point => {
      const z = zAt(column)
      const [out, down] = place(row)
      return { at: place3D(x + side * out, top(z) - down, z), u: z / size, v: v(row), sky: 0.85 }
    })
  return [
    cliff,
    band(
      'frieze',
      1,
      (row) => [0.06, friezeHigh * (1 - row) + 0.04],
      (row) => 0.02 + row * 0.48,
      friezeHigh * 2,
    ),
    band(
      'flags',
      5,
      (row) => {
        const turn = (row / 5) * Math.PI
        return [Math.sin(turn) * 0.32, friezeHigh + 0.14 + Math.cos(turn) * 0.14]
      },
      (row) => 0.05 + row * 0.03,
      3,
    ),
    band(
      'decal-fringe',
      3,
      (row) => {
        const hang = clamp(1 - row / 3, 0, 1.3)
        return [0.12 + hang ** 0.5 * 0.2, hang ** 1.5 * 0.56 - 0.1]
      },
      (row) => 0.02 + (row / 3) * 0.96,
      2.2,
    ),
  ]
}

/** Terraced country behind the ridge, in strips so that far ones can be left out. */
export function hills(from: number, to: number): BuiltMesh[] {
  const columns = Math.ceil((to - from) / 5)
  const rows = 74
  const zAt = (row: number) => hillsFront + (hillsBack - hillsFront) * (row / rows) ** 1.35
  const field = sheet('fields', columns, rows, (column, row): Point => {
    const x = from + ((to - from) * column) / columns
    const z = row < 0 ? hillsFront + 1 : zAt(row)
    return { at: place3D(x, hillAt(x, z), z), u: x / 74, v: -z / 74, sky: 0.95 }
  })
  const skirt = sheet('clay', columns, 6, (column, row): Point => {
    const x = from + ((to - from) * column) / columns
    const down = (1 - row / 6) * 40
    return {
      at: place3D(x, hillAt(x, hillsFront) - down, hillsFront + noise(x / 6, down / 7, 17) * 1.6 * smooth(0, 4, down)),
      u: x / 24,
      v: 1 - down / 40,
      sky: clamp(0.7 - down * 0.02, 0.1, 1),
    }
  })
  return [field, skirt]
}

export const chunk = 200
export function landMeshes(from: number, to: number): BuiltMesh[] {
  return blocks.flatMap((block) => {
    const [start, end] = [Math.max(from, block.from), Math.min(to, block.to)]
    if (end - start < 0.01) return []
    const made = front(block, start, end)
    if (start === block.from) made.push(...cap(block, start, -1))
    if (end === block.to) made.push(...cap(block, end, 1))
    return made
  })
}
