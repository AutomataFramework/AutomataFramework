// Draws the canyon: walls, floor, free stones, the flat country above and the mesas on the horizon.
import type { BuiltMesh } from '@automataframework/3d'
import { type Vector3D, clamp } from '@automataframework/core'
import {
  type Pillar,
  canyonLength,
  frameAt,
  groundAt,
  halfWidth,
  noise,
  place3D,
  rimHeight,
  riverHalf,
  smooth,
  stones,
  wallAt,
} from '../canyon.ts'
import { type Point, join, sheet, unit } from './mesh.ts'

const chunk = 94
const pace = 94 / 38
const wallRows = 62
/** Metres of canyon in one turn of the wall picture. */
const turn = 176
/** The share of the wall picture that the face takes. The rest is the ground on top. */
const face = 0.93
const rim = [0.8, 2.4, 6, 13, 26, 44]

/** How much sky a point on a wall sees: less low down in a narrow place, and less in a hollow. */
function skyAt(side: number, s: number, y: number, here: number): number {
  const across = here + wallAt(-side, s, rimHeight(s, -side) * 0.8)
  const over = Math.max(rimHeight(s, -side) - y, 0)
  const shut = over / Math.hypot(over, across)
  const around =
    (wallAt(side, s - 5, y) + wallAt(side, s + 5, y) + wallAt(side, s, y + 4) + wallAt(side, s, Math.max(y - 4, 0))) / 4
  return (1 - 0.8 * shut) * clamp(1 - (here - around) * 0.22, 0.35, 1.15)
}

function wall(side: number, from: number, columns: number): BuiltMesh {
  // The left wall's picture runs back along the river, so that it is never mirrored.
  return sheet('strata', columns, wallRows + rim.length, (index, row): Point => {
    const s = clamp(from + (side < 0 ? index : columns - index) * pace, 0, canyonLength)
    const top = rimHeight(s, side)
    const u = (side * s) / -turn
    if (row <= wallRows) {
      const y = -2 + ((top + 2) * Math.max(row, 0)) / wallRows
      const d = wallAt(side, s, y)
      return {
        at: place3D(s, d * side, y),
        u,
        v: (clamp(y / top) * face * row) / Math.max(row, 1),
        sky: skyAt(side, s, y, d),
      }
    }
    const out = rim[Math.min(row - wallRows, rim.length) - 1]! + (row - wallRows > rim.length ? 4 : 0)
    const d = wallAt(side, s, top) + out
    const y =
      top + noise(s / 9, d / 9, 41) * Math.min(out * 0.12, 0.9) + Math.min(out, 6) * 0.12 - smooth(13, 44, out) * 2.4
    return {
      at: place3D(s, d * side, y),
      u,
      v: face + (1 - face) * clamp(out / 46, 0.02, 0.95),
      sky: 1,
    }
  })
}

/** Shares of the way from the river's middle to its edge, then from the edge to the foot of the wall. */
const bed = [0, 0.3, 0.55, 0.75, 0.9, 0.98]
const beach = [0, 0.05, 0.11, 0.18, 0.27, 0.37, 0.48, 0.6, 0.72, 0.86, 1]
const half = bed.length + beach.length - 1
function floor(from: number, columns: number): BuiltMesh {
  return sheet('bank', columns, half * 2, (index, row): Point => {
    const s = clamp(from + index * pace, 0, canyonLength)
    // V runs from the right bank to the left one, so that the sheet faces up.
    const place = Math.min(Math.abs(half - row), half)
    const side = row > half ? -1 : 1
    const river = riverHalf(s)
    const lip = river + 0.8
    const edge = Math.max(wallAt(side, s, 4) + 1.5, lip + 1)
    const wet = place < bed.length
    const share = wet ? bed[place]! : beach[place - bed.length]!
    const d = side * (wet ? share * river : lip + share * (edge - lip))
    const over = rimHeight(s, side) * 0.9
    const shut = over / Math.hypot(over, halfWidth(s) * 1.4)
    return {
      at: place3D(s, d, groundAt(s, d)),
      u: s / 42,
      v: wet ? share * 0.2 : 0.22 + share * 0.76,
      sky: (1.05 - 0.8 * shut) * (wet ? 1 : 1 - 0.35 * smooth(0.8, 1, share)),
    }
  })
}

/** The canyon ends at a cliff, and the river comes over it. */
function headwall(): BuiltMesh {
  const s = canyonLength - 7
  const top = rimHeight(s, 1) + 1
  return sheet('strata', 34, wallRows + 3, (index, row): Point => {
    const d = (index / 34 - 0.5) * 92
    const y = -2 + ((top + 2) * Math.min(Math.max(row, 0), wallRows)) / wallRows
    const back = Math.max(row - wallRows, 0) * 14
    const share = clamp(y / top)
    const bow = 5 * (d / 40) ** 2
    const at =
      s -
      bow +
      share * 9 +
      back +
      noise(d / 11, y / 9, 71) * 1.8 +
      noise(d / 4, y / 5, 72) * 0.7 +
      noise(0.5, y / 2, 73) * 0.9
    const middle = frameAt(canyonLength)
    const over = at - canyonLength
    const base = place3D(canyonLength, d, y)
    return {
      at: {
        x: base.x + middle.along.x * over,
        y,
        z: base.z + middle.along.z * over,
      },
      u: d / turn + 0.37,
      v: row > wallRows ? 0.97 : share * face,
      sky: 0.45 + share * 0.5,
    }
  })
}

/** One stone: rings of points round a chain of pillars. The layers in it line up with the layers in the walls. */
function stone(chain: readonly Pillar[], seed: number, rough = 1, high = 68): BuiltMesh[] {
  const nodes: { at: Vector3D; wide: number }[] = [
    ...chain.map(({ from, wide }) => ({ at: from, wide })),
    { at: chain.at(-1)!.to, wide: chain.at(-1)!.narrow },
  ]
  const lengths = [0]
  for (const [index, { at }] of nodes.entries())
    if (index) {
      const last = nodes[index - 1]!.at
      lengths.push(lengths[index - 1]! + Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z))
    }
  const total = lengths.at(-1)!
  const widest = Math.max(...nodes.map(({ wide }) => wide))
  const around = Math.round(clamp(widest * 4, 14, 40))
  const rings = Math.round(clamp(total / (widest * 0.22), 8, 46))
  const on = (metre: number) => {
    const next = clamp(
      lengths.findIndex((length) => length >= metre),
      1,
      nodes.length - 1,
    )
    const share = (metre - lengths[next - 1]!) / (lengths[next]! - lengths[next - 1]!)
    const [from, to] = [nodes[next - 1]!, nodes[next]!]
    const mixed = (a: number, b: number) => a + (b - a) * share
    return {
      at: {
        x: mixed(from.at.x, to.at.x),
        y: mixed(from.at.y, to.at.y),
        z: mixed(from.at.z, to.at.z),
      },
      wide: mixed(from.wide, to.wide),
    }
  }
  const cap = 4
  // The rings of a leaning stone are all level the same way, so that its skin never twists.
  const [first, end] = [nodes[0]!.at, nodes.at(-1)!.at]
  const lean = Math.hypot(end.x - first.x, end.z - first.z)
  const level = lean > 4 ? { x: -(end.z - first.z) / lean, y: 0, z: (end.x - first.x) / lean } : { x: 1, y: 0, z: 0 }
  const turns = Math.max(0.07, (widest * 3.14) / turn)
  const point = (index: number, ring: number): Point => {
    const metre = (clamp(ring, 0, rings) / rings) * total
    const { at, wide } = on(metre)
    const before = on(clamp(metre - 1.5, 0, total)).at
    const after = on(clamp(metre + 1.5, 0, total)).at
    const way = unit({
      x: after.x - before.x,
      y: after.y - before.y,
      z: after.z - before.z,
    })
    // Two directions across the chain, one of them always level.
    const flat = Math.hypot(way.x, way.z)
    const side = unit({
      x: level.x - way.x * (level.x * way.x + level.z * way.z),
      y: -way.y * (level.x * way.x + level.z * way.z),
      z: level.z - way.z * (level.x * way.x + level.z * way.z),
    })
    const other = {
      x: way.y * side.z - way.z * side.y,
      y: way.z * side.x - way.x * side.z,
      z: way.x * side.y - way.y * side.x,
    }
    const angle = (index / around) * Math.PI * 2
    const [c, n] = [Math.cos(angle), Math.sin(angle)]
    const out = {
      x: side.x * c + other.x * n,
      y: side.y * c + other.y * n,
      z: side.z * c + other.z * n,
    }
    const closing = ring > rings ? Math.sqrt(Math.max(0, 1 - ((ring - rings) / cap) ** 2)) : 1
    const place = {
      x: at.x + out.x * wide,
      y: at.y + out.y * wide,
      z: at.z + out.z * wide,
    }
    const bump =
      (noise(place.x / 5 + seed, place.y / 6 + place.z / 5, seed) * 0.13 +
        noise(place.x / 2.1 + place.z / 2.3, place.y / 1.5, seed + 1) * 0.06 +
        noise(seed, place.y / 1.9, seed + 2) * 0.09) *
      wide *
      rough
    const reach = (wide + bump) * closing
    const lift = ring > rings ? ((ring - rings) / cap) * wide * 0.32 : 0
    const final = {
      x: at.x + out.x * reach + way.x * lift,
      y: at.y + out.y * reach + way.y * lift,
      z: at.z + out.z * reach + way.z * lift,
    }
    return {
      at: final,
      // The picture runs out and back round the stone, so that it has no seam.
      u:
        Math.abs(1 - (((((index / around) * 2) % 2) + 2) % 2)) * turns * (1 - flat) +
        (metre * flat) / turn +
        seed * 0.13,
      v: clamp(final.y / high, 0.01, 1) * face,
      sky: clamp(0.62 + 0.3 * out.y + final.y / 160, 0.2, 1),
    }
  }
  const skin = sheet('strata', around, rings + cap, point)
  if (lean > 4 || high > 80) return [skin]
  // A standing stone wears the same sand and scrub on top as the country above.
  const crest = sheet('country', around, cap, (index, ring) => {
    const { at } = point(index, rings + 0.3 + (ring * (cap - 0.3)) / cap)
    return {
      at: { ...at, y: at.y + 0.05 },
      u: at.x / 13,
      v: at.z / 13,
      sky: 0.95,
    }
  })
  return [skin, crest]
}

const bySkin = (built: BuiltMesh[][]) =>
  [0, 1].flatMap((part) => {
    const same = built.flatMap((one) => one[part] ?? [])
    return same.length ? [join(same)] : []
  })

const samples = Array.from({ length: canyonLength / 10 }, (_, index) => ({
  s: index * 10,
  ...frameAt(index * 10),
}))
function nearest(x: number, z: number) {
  let best = { s: 0, far: Infinity, side: 1 }
  for (const { s, x: left, z: top, along } of samples) {
    const far = Math.hypot(x - left, z - top)
    if (far < best.far)
      best = {
        s,
        far,
        side: (z - top) * along.x - (x - left) * along.z < 0 ? -1 : 1,
      }
  }
  return best
}

/** The flat country above, cut away where the canyon is. */
function plateau(): BuiltMesh {
  const cell = 24
  const [left, right] = [Math.min(...samples.map(({ x }) => x)) - 900, Math.max(...samples.map(({ x }) => x)) + 900]
  const [far, near] = [Math.min(...samples.map(({ z }) => z)) - 1100, 700]
  const columns = Math.ceil((right - left) / cell)
  const rows = Math.ceil((near - far) / cell)
  const known = new Map<number, ReturnType<typeof nearest>>()
  const spot = (column: number, row: number) => {
    const key = (row + 1) * (columns + 3) + column + 1
    const found = known.get(key) ?? nearest(left + column * cell, near - row * cell)
    known.set(key, found)
    return found
  }
  return sheet(
    'country',
    columns,
    rows,
    (column, row): Point => {
      const [x, z] = [left + column * cell, near - row * cell]
      const { s, far: gone, side } = spot(column, row)
      const calm = smooth(60, 320, gone)
      const y =
        (rimHeight(s, side) - 1) * (1 - calm) +
        67 * calm +
        noise(x / 120, z / 120, 51) * 7 * calm +
        noise(x / 40, z / 40, 52) * 1.4
      return { at: { x, y, z }, u: x / 60, v: -z / 60, sky: 1 }
    },
    (column, row) =>
      [0, 1].every((x) =>
        [0, 1].every((y) => {
          const { s, far: gone, side } = spot(column + x, row + y)
          return gone > wallAt(side, s, rimHeight(s, side)) + 14 && s > 12 && s < canyonLength - 24 ? true : gone > 120
        }),
      ),
  )
}

/** Mesas on the horizon: [metres along, metres to the side, radius, height]. */
const mesas = [
  [-160, 210, 90, 120],
  [120, -330, 120, 128],
  [430, 300, 85, 142],
  [640, -260, 70, 124],
  [830, 330, 140, 132],
  [980, -420, 150, 150],
  [1230, 290, 90, 138],
  [1420, -300, 100, 126],
  [1660, 330, 120, 140],
  [1900, -190, 95, 146],
  [2080, 60, 130, 158],
  [2110, 330, 80, 136],
  [2020, -460, 160, 140],
] as const
function mesa([s, d, radius, height]: (typeof mesas)[number], seed: number) {
  const past = Math.max(0, s - canyonLength) + Math.min(0, s)
  const { along } = frameAt(clamp(s, 0, canyonLength))
  const base = place3D(clamp(s, 0, canyonLength), d, 0)
  const at = (y: number) => ({
    x: base.x + along.x * past,
    y,
    z: base.z + along.z * past,
  })
  return stone(
    [
      { from: at(58), to: at(92), wide: radius * 1.5, narrow: radius * 1.02 },
      { from: at(92), to: at(96), wide: radius * 1.02, narrow: radius * 0.9 },
      {
        from: at(96),
        to: at(height),
        wide: radius * 0.9,
        narrow: radius * 0.84,
      },
    ],
    seed,
    0.75,
    height + 6,
  )
}

export function rockMeshes(): BuiltMesh[] {
  const meshes: BuiltMesh[] = []
  for (let from = 0; from < canyonLength; from += chunk) {
    const columns = Math.min(38, Math.ceil((canyonLength - from) / pace))
    meshes.push(wall(-1, from, columns), wall(1, from, columns), floor(from, columns))
  }
  meshes.push(plateau(), headwall())
  meshes.push(...bySkin(stones.map((chain, index) => stone(chain, 60 + index * 3))))
  meshes.push(...bySkin(mesas.map((one, index) => mesa(one, 120 + index * 5))))
  return meshes
}
