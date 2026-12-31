// The canyon as arithmetic. The rules fly through these functions and the screen draws them, so what you see is what
// you hit. `s` is metres along the river, `d` is metres to the right of it, `y` is height above the water.
import { type Vector3D, clamp, cosine, sine } from '@automataframework/core'

export const canyonLength = 1880
/** The flight begins here, with canyon already behind the bird. */
export const startAt = 70
export const nestAt = 1770

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (from: number, to: number, share: number) => from + (to - from) * share
export const smooth = (from: number, to: number, value: number) => ease(clamp((value - from) / (to - from)))

/** Smooth noise from -1 to 1, the same on every machine. */
export function noise(x: number, y: number, seed: number): number {
  const left = Math.floor(x)
  const low = Math.floor(y)
  const across = ease(x - left)
  const up = ease(y - low)
  const bottom = mix(hash(left, low, seed), hash(left + 1, low, seed), across)
  const top = mix(hash(left, low + 1, seed), hash(left + 1, low + 1, seed), across)
  return mix(bottom, top, up) * 2 - 1
}
const ridge = (x: number, y: number, seed: number) => 1 - Math.abs(noise(x, y, seed)) * 2

/** Rows of [metres along, value], joined by smooth steps. */
function along(rows: readonly (readonly [number, number])[], s: number): number {
  let last = rows[0]!
  for (const row of rows) {
    if (s <= row[0]) return row === last ? row[1] : mix(last[1], row[1], smooth(last[0], row[0], s))
    last = row
  }
  return last[1]
}
/** Half the width at the foot of the walls: a gorge, an open basin, a tight slot, then the bowl with the nest. */
const widths = [
  [0, 21],
  [160, 17],
  [330, 21],
  [420, 15],
  [560, 44],
  [860, 48],
  [980, 19],
  [1080, 10.5],
  [1240, 9.5],
  [1330, 13],
  [1430, 9.5],
  [1540, 14],
  [1640, 46],
  [1770, 60],
  [1850, 34],
  [1880, 16],
] as const
export const halfWidth = (s: number) => along(widths, s)
/** 0 for broken cliffs, 1 for smooth stone that water carved. */
export const carved = (s: number) => smooth(960, 1080, s) * (1 - smooth(1500, 1600, s))
const rims = [
  [0, 66],
  [400, 74],
  [700, 62],
  [1000, 72],
  [1200, 58],
  [1500, 62],
  [1770, 78],
  [1880, 84],
] as const
export const rimHeight = (s: number, side: number) =>
  along(rims, s) + 6 * noise(s / 130, side * 3.7, 21) + 2.2 * noise(s / 34, side * 9.1, 22)
export const riverHalf = (s: number) =>
  Math.min(halfWidth(s) * mix(0.46, 0.95, carved(s)), mix(12, 40, smooth(1600, 1740, s))) + noise(s / 22, 0.5, 31) * 1.2

const step = 2
const spots = Array.from({ length: canyonLength / step + 41 }, () => ({
  x: 0,
  z: 0,
  along: { x: 0, z: 0 },
}))
{
  let x = 0
  let z = 0
  for (const [index, spot] of spots.entries()) {
    const s = index * step
    const slot = carved(s)
    const turn =
      0.5 * sine(s / 104 + 0.4) + 0.34 * sine(s / 205 + 2.1) + slot * 0.42 * sine(s / 58) - 0.25 * smooth(560, 900, s)
    Object.assign(spot, { x, z, along: { x: sine(turn), z: -cosine(turn) } })
    x += sine(turn) * step
    z -= cosine(turn) * step
  }
}
export type Frame = { x: number; z: number; along: { x: number; z: number } }
/** The middle of the river and the way it runs. */
export function frameAt(s: number): Frame {
  const place = clamp(s / step, 0, spots.length - 1.001)
  const index = Math.floor(place)
  const share = place - index
  const from = spots[index]!
  const to = spots[index + 1]!
  const x = mix(from.along.x, to.along.x, share)
  const z = mix(from.along.z, to.along.z, share)
  const length = Math.sqrt(x * x + z * z)
  return {
    x: mix(from.x, to.x, share),
    z: mix(from.z, to.z, share),
    along: { x: x / length, z: z / length },
  }
}
export function place3D(s: number, d: number, y: number): Vector3D {
  const { x, z, along: way } = frameAt(s)
  return { x: x - way.z * d, y, z: z + way.x * d }
}
/** Finds where a place lies along the river, starting from a guess nearby. */
export function locate(place: Vector3D, guess: number): { s: number; d: number } {
  let s = guess
  for (let round = 0; round < 5; round++) {
    const { x, z, along: way } = frameAt(s)
    s = clamp(s + ((place.x - x) * way.x + (place.z - z) * way.z) * 0.9, 0, canyonLength)
  }
  const { x, z, along: way } = frameAt(s)
  return { s, d: (place.z - z) * way.x - (place.x - x) * way.z }
}

/** How far a wall has stepped back by each share of its height. Steep faces, then ledges of softer rock. */
const terraces = [
  [0, 0],
  [0.05, 0.6],
  [0.27, 1.9],
  [0.31, 5.2],
  [0.36, 5.8],
  [0.6, 7.2],
  [0.645, 11.6],
  [0.7, 12.3],
  [0.9, 13.6],
  [1, 16],
] as const
function setback(share: number): number {
  let last: readonly [number, number] = terraces[0]
  for (const row of terraces) {
    if (share <= row[0]) return row === last ? row[1] : mix(last[1], row[1], (share - last[0]) / (row[0] - last[0]))
    last = row
  }
  return last[1]
}
/** Metres from the river's middle to the rock on one side (-1 left, 1 right) at a height. */
export function wallAt(side: number, s: number, y: number): number {
  const slot = carved(s)
  const lane = side * 40
  const open = smooth(18, 44, halfWidth(s))
  // Layers dip a little along the canyon, as real ones do.
  const share = clamp(y / rimHeight(s, side) + 0.035 * noise(s / 90, lane, 5), 0, 1)
  const buttress = ridge(s / 47, lane + 0.5, 1) * mix(3.4, 6.5, open) + ridge(s / 19, lane + 3.5, 2) * 1.9
  const broken = noise(s / 9, y / 13 + lane, 3) * 1.7 + noise(s / 3.4, y / 4.5 + lane, 4) * 0.55
  const layer = (hash(Math.floor(y / 1.7 + noise(s / 40, lane, 6) * 1.5), side, 7) - 0.5) * 0.8
  const cliff = setback(share) * mix(0.75, 1.5, open) - buttress * mix(0.45, 1, share) + broken + layer + 2
  const swirl =
    2.6 * noise(s / 23 + y / 60, y / 17 + lane, 8) + 1.1 * noise(s / 8 + y / 21, y / 9 + lane, 9) + share * share * 7
  return Math.max(halfWidth(s) + mix(cliff, swirl, slot), 6.2)
}
/** The bed, the banks and the scree at the foot of the walls. */
export function groundAt(s: number, d: number): number {
  const out = Math.abs(d)
  const river = riverHalf(s)
  const side = d < 0 ? -1 : 1
  if (out < river) return -2.6 * (1 - (out / river) ** 4) - 0.25
  const foot = Math.max(halfWidth(s) - river, 1)
  const share = clamp((out - river) / foot)
  const bumps = noise(s / 7, d / 7, 11) * 0.55 + noise(s / 21, d / 15, 12) * 0.9
  // The river has cut a small step in its bank, which keeps the ripples from fraying the shore.
  return (
    -0.25 +
    smooth(0, 0.8, out - river) * 0.75 +
    share * 1.1 +
    share ** 3 * 4.6 * (1 - carved(s)) +
    bumps * smooth(0, 0.35, share) * (0.6 + side * 0.05)
  )
}

export type Pillar = {
  from: Vector3D
  to: Vector3D
  wide: number
  narrow: number
}
const pillar = (from: readonly number[], to: readonly number[], wide: number, narrow = wide): Pillar => ({
  from: place3D(from[0]!, from[1]!, from[2]!),
  to: place3D(to[0]!, to[1]!, to[2]!),
  wide,
  narrow,
})
/** An arch is a chain of leaning pillars that follows half an ellipse. */
function arch(s: number, left: number, right: number, height: number, foot: number, crown: number, skew = 0) {
  const parts = 16
  const point = (index: number) => {
    const angle = Math.PI * (1 - index / parts)
    return [
      s + skew * (index / parts - 0.5),
      (left + right) / 2 + ((right - left) / 2) * cosine(angle),
      -3 + (height + 3) * sine(angle) ** 0.75,
    ]
  }
  const thick = (index: number) => mix(foot, crown, sine((Math.PI * index) / parts))
  return Array.from({ length: parts }, (_, index) =>
    pillar(point(index), point(index + 1), thick(index), thick(index + 1)),
  )
}
/** Free-standing rock, as chains. Each chain is drawn as one stone. */
export const stones: readonly (readonly Pillar[])[] = [
  arch(300, -27, 25, 31, 6, 3.6, 8),
  [pillar([612, 12, -4], [614, 13, 20], 6.4, 4.4), pillar([614, 13, 20], [613, 12, 39], 4.4, 3.2)],
  [pillar([668, -21, -4], [667, -20, 26], 7.4, 5), pillar([667, -20, 26], [669, -21, 47], 5, 3.4)],
  arch(752, -58, 9, 38, 8.4, 4.6, -14),
  [pillar([800, 27, -4], [802, 28, 18], 6.6, 4), pillar([802, 28, 18], [801, 28, 30], 4, 4.8)],
  [pillar([868, -9, -4], [866, -8, 24], 6.8, 4.6), pillar([866, -8, 24], [867, -8, 42], 4.6, 2.8)],
  [pillar([1140, -16, 15], [1146, 16, 21], 3.2, 2.7)],
  [pillar([1292, -19, 24], [1284, 18, 14], 3.4, 2.8)],
  [pillar([1462, -16, 12], [1466, 17, 17], 2.6, 2.4)],
  arch(1604, -34, 32, 34, 7, 4.2, 6),
  // The pillar that holds the nest.
  [pillar([nestAt, 0, -4], [nestAt, 0, 13], 7.6, 5.4), pillar([nestAt, 0, 13], [nestAt, 0, 23], 5.4, 5.2)],
]
export const nest3D = place3D(nestAt, 0, 24.9)
const pillars = stones.flat()

/** Metres from a place to one pillar's face, and the way out of it. */
function pillarGap(place: Vector3D, { from, to, wide, narrow }: Pillar) {
  const line = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }
  const share = clamp(
    ((place.x - from.x) * line.x + (place.y - from.y) * line.y + (place.z - from.z) * line.z) /
      (line.x * line.x + line.y * line.y + line.z * line.z),
  )
  const x = place.x - from.x - line.x * share
  const y = place.y - from.y - line.y * share
  const z = place.z - from.z - line.z * share
  const far = Math.sqrt(x * x + y * y + z * z) || 0.001
  return {
    gap: far - mix(wide, narrow, share),
    out3D: { x: x / far, y: y / far, z: z / far },
  }
}
export type Gap = { gap: number; out3D: Vector3D }
/** The nearest rock to a place: how far off it is and which way is clear of it. Water is not rock. */
export function rockNear(place: Vector3D, s: number, d: number): Gap {
  let best: Gap = { gap: 99, out3D: { x: 0, y: 1, z: 0 } }
  const { along: way } = frameAt(s)
  for (const side of [-1, 1]) {
    const here = wallAt(side, s, place.y)
    const lean = (wallAt(side, s + 1.2, place.y) - wallAt(side, s - 1.2, place.y)) / 2.4
    const slope = (wallAt(side, s, place.y + 1) - wallAt(side, s, place.y - 1)) / 2
    const length = Math.sqrt(1 + lean * lean + slope * slope)
    const gap = (here - d * side) / length
    if (gap >= best.gap) continue
    // The wall is where `d * side` meets `wallAt`, so its slope along each axis points clear of it.
    best = {
      gap,
      out3D: {
        x: (way.z * side + lean * way.x) / length,
        y: slope / length,
        z: (-way.x * side + lean * way.z) / length,
      },
    }
  }
  const ground = groundAt(s, d)
  const over = place.y - ground
  if (ground > 0 && over < best.gap) best = { gap: over, out3D: { x: 0, y: 1, z: 0 } }
  for (const one of pillars) {
    if (Math.abs(place.x - one.from.x) + Math.abs(place.z - one.from.z) > 90) continue
    const found = pillarGap(place, one)
    if (found.gap < best.gap) best = found
  }
  return best
}
