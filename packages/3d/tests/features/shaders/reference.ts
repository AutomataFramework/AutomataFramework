// The shared functions of the 3D shaders in plain TypeScript, written from the WGSL and the GLSL of `surfaces/` and
// `built-scene/`. A test compares each TSL function with them. Every case is a list of numbers, four for each vector.
import { clamp, cross, dot, normalize3D } from '@automataframework/core'

/** Numbers from -1 to 1 that are equal in every run. */
function sequence(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 31 - 1
  }
}
type Numbers = readonly number[]
const vector = ([x, y, z]: Numbers) => ({ x: x!, y: y!, z: z! })
const unit = (next: () => number) => {
  const { x, y, z } = normalize3D({ x: next(), y: next(), z: next() + 1.5 })
  return [x, y, z, 0]
}
const list = (count: number, make: (index: number) => Numbers) =>
  Array.from({ length: count }, (_, index) => make(index))
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

/** Pixel. */
export const thresholds = {
  cases: list(64, (index) => [(index % 8) + 0.5, Math.floor(index / 8) + 32.5, 0, 0]),
  expected: ([x, y]: Numbers) => [(bayer[(Math.floor(x!) % 4) + 4 * (Math.floor(y!) % 4)]! + 0.5) / 16],
}
const random = sequence(7)
/** Normal | sun and ambient | strength and glow. */
export const lights = {
  cases: list(200, () => [
    ...unit(random),
    ...unit(random).with(3, (random() + 1) / 2),
    random() + 1,
    (random() + 1) / 3,
    0,
    0,
  ]),
  expected(given: Numbers) {
    const normal = vector(given)
    const [ambient, sun, glow] = [given[7]!, given[8]!, given[9]!]
    const studio = Math.max(0, dot(normal, normalize3D({ x: -0.5, y: 0.8, z: 0.6 })))
    return [
      Math.max(glow, ambient + (1 - ambient) * sun * Math.max(0, dot(normal, vector(given.slice(4))))),
      0.45 + 0.14 * normal.y + 0.41 * studio,
    ]
  },
}

/** Three rows of four for each of 128 joints. */
export const rows = Float32Array.from({ length: 128 * 12 }, sequence(3))
/** Joints | weights. */
export const skins = {
  cases: list(100, (index) => [index, 127 - index, (index * 13) % 128, 5, 0.4, 0.3, 0.2, 0.1]),
  /** The four columns. */
  expected: (given: Numbers) =>
    Array.from({ length: 16 }, (_, index) => {
      const [row, column] = [index % 4, index >> 2]
      if (row === 3) return Number(column === 3)
      return [0, 1, 2, 3].reduce((sum, slot) => sum + rows[given[slot]! * 12 + row * 4 + column]! * given[4 + slot]!, 0)
    }),
}

const extent = 1.18
/** Clip centre | three axes in clip space | pixel size. */
export const ellipses = {
  cases: list(300, (index) => {
    const depth = 0.05 + (random() + 1) * 4
    const size = 10 ** (random() * 2 - 1)
    const axis = () => [random() * size, random() * size, random() * size, random() * size * 0.3]
    const centre = [random() * 1.6 * depth, random() * 1.6 * depth, random() * 1.2 * depth, depth]
    const pixel = [0.002 + (index % 5) * 0.02, 0.004 + (index % 3) * 0.03, 0, 0]
    return [...centre, ...axis(), ...axis(), ...axis().map((value) => (index % 11 ? value : 0)), ...pixel]
  }),
  expected(given: Numbers, webgl2: boolean) {
    const [x, y, z, w] = given as [number, number, number, number]
    const seen = w > 0.12 && z >= (webgl2 ? -w : 0) && Math.max(Math.abs(x), Math.abs(y)) <= 1.45 * w
    const [across, down] = [clamp(x / w, -1, 1), clamp(y / w, -1, 1)]
    const slopes = [4, 8, 12].map(
      (at) => [given[at]! - across * given[at + 3]!, given[at + 1]! - down * given[at + 3]!] as const,
    )
    const cap = 0.45 * w
    const pixel = [16, 17].map((at) => Math.min(given[at]! * w, cap))
    const sum = (value: (slope: readonly [number, number]) => number) =>
      slopes.reduce((total, slope) => total + value(slope), 0)
    const [xx, yy, xy] = [sum(([left]) => left ** 2), sum(([, top]) => top ** 2), sum(([left, top]) => left * top)]
    const largest = 0.5 * (xx + yy + Math.hypot(xx - yy, 2 * xy))
    const gain = clamp((cap ** 2 - Math.max(...pixel) ** 2) / Math.max(largest, 1e-20), 0, 1)
    const variance = [xx * gain + pixel[0]! ** 2, yy * gain + pixel[1]! ** 2] as const
    const first = Math.sqrt(variance[0])
    const shear = (xy * gain) / Math.max(first, 1e-8)
    const k = Math.sqrt(clamp((gain ** 2 * (xx * yy - xy ** 2)) / (variance[0] * variance[1] - (xy * gain) ** 2)))
    const fade = clamp((w - 0.12) / Math.max(1e-6, extent * Math.hypot(given[7]!, given[11]!, given[15]!)))
    return [Number(seen), ...slopes[0]!, first, shear, Math.sqrt(Math.max(0, variance[1] - shear ** 2)), k, fade]
  },
}
/** Three axes, of which each is the shortest in turn, two are equal in some and one is nothing in some. */
export const axes = {
  cases: list(240, (index) => {
    const lengths = [
      [0.2, 1, 2],
      [1, 0.2, 2],
      [1, 2, 0.2],
      [1, 1, 0.3],
      [0.3, 1, 1],
      [0, 1, 1],
      [1, 0, 2],
      [2, 1, 0],
    ][index % 8]!
    const three = lengths.flatMap((length) => unit(random).map((value) => value * length))
    return three.concat(random(), random(), random(), random())
  }),
  /** The axes with the shortest first, and the normal of the axes as they came for the slopes in the last vector. */
  expected(given: Numbers) {
    const all = [0, 4, 8].map((at) => vector(given.slice(at)))
    const [a, b, c] = all.map((axis) => dot(axis, axis)) as [number, number, number]
    const start = b < a && b <= c ? 1 : c < a ? 2 : 0
    const sorted = [0, 1, 2].map((index) => all[(start + index) % 3]!)
    const raw = a ? all[0]! : cross(all[1]!, all[2]!)
    const normal = dot(raw, raw) ? normalize3D(raw) : raw
    const sign = given[12]! * given[15]! < given[13]! * given[14]! ? -1 : 1
    return [...sorted, { x: normal.x * sign, y: normal.y * sign, z: normal.z * sign }].flatMap(({ x, y, z }) => [
      x,
      y,
      z,
    ])
  },
}
/** Opacity and a place in the quad. */
export const covers = {
  cases: list(200, () => [(random() + 1) / 2, random() * extent, random() * extent, 0]),
  expected: ([opacity, x, y]: Numbers) => {
    const t = clamp(2 * (x! ** 2 + y! ** 2) - 1)
    return [opacity! * (1 - t * t * (3 - 2 * t))]
  },
}
/** A clip position. */
export const depths = {
  cases: list(100, () => [0, 0, random(), 1 + random() / 2]),
  expected: ([, , z, w]: Numbers, webgl2: boolean) => [webgl2 ? (z! / w!) * 0.5 + 0.5 : z! / w!],
}
