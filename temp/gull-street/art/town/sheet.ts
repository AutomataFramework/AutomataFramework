// Turns simple shapes into triangles, sorted by the surface that covers them. Lengths are metres and y is up.
import type { Vector3D } from '@automataframework/core'
import type { Finish } from '../../src/paint.ts'

export type Triple = readonly [number, number, number]
type Corner = readonly [number, number]
type Part = { positions: number[]; normals: number[]; tangents: number[]; uv: number[] }
/** A wall seen from outside: `right` runs along it, `out` points away from it. */
export type Frame = { origin: Triple; right: Triple; out: Triple }
export type Solid = { centre3D: Vector3D; size3D: Vector3D; layer: 'world' | 'props' }

export const sheet = {
  parts: new Map<Finish, Part>(),
  /** The big shapes. Only these shade their surroundings. */
  blockers: [] as number[],
  solids: [] as Solid[],
}
const add = (a: Triple, b: Triple, scale = 1): Triple => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale]
const minus = (a: Triple, b: Triple): Triple => add(a, b, -1)
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function unit(a: Triple): Triple {
  const length = Math.hypot(...a) || 1
  return [a[0] / length, a[1] / length, a[2] / length]
}
const mixed = (a: Triple, b: Triple, share: number): Triple => add(a, minus(b, a), share)

const clean = (value: number) => Math.round(value * 1e9) / 1e9
export function facing(x: number, z: number, degrees: number, y = 0): Frame {
  const angle = (degrees * Math.PI) / 180
  return {
    origin: [x, y, z],
    right: [clean(Math.cos(angle)), 0, clean(-Math.sin(angle))],
    out: [clean(Math.sin(angle)), 0, clean(Math.cos(angle))],
  }
}
export const ground = facing(0, 0, 0)
export const place = ({ origin, right, out }: Frame, [across, up, front]: Triple): Triple => [
  origin[0] + right[0] * across + out[0] * front,
  origin[1] + up,
  origin[2] + right[2] * across + out[2] * front,
]
const turned = ({ right, out }: Frame, [across, up, front]: Triple): Triple => [
  right[0] * across + out[0] * front,
  up,
  right[2] * across + out[2] * front,
]

function partFor(finish: Finish) {
  let part = sheet.parts.get(finish)
  if (!part) sheet.parts.set(finish, (part = { positions: [], normals: [], tangents: [], uv: [] }))
  return part
}
function triangle(
  part: Part,
  points: readonly Triple[],
  normals: readonly Triple[],
  tangent: Triple,
  uv: readonly Corner[],
) {
  for (const index of [0, 1, 2]) {
    part.positions.push(...points[index]!)
    part.normals.push(...normals[index]!)
    part.tangents.push(...tangent)
    part.uv.push(...uv[index]!)
  }
}

type QuadOptions = {
  /** Splits a big face so shade can change across it. */
  cell?: number
  blocks?: boolean
  normals?: readonly [Triple, Triple, Triple, Triple]
  uv?: readonly [Corner, Corner, Corner, Corner]
}
/** Four corners, counter-clockwise from outside, starting at the lower left. */
export function quad(finish: Finish, corners: readonly [Triple, Triple, Triple, Triple], options: QuadOptions = {}) {
  const [a, b, c, d] = corners
  const { cell = Infinity, blocks = false, normals } = options
  const flat = unit(cross(minus(b, a), minus(d, a)))
  const right = unit(minus(b, a))
  const up = cross(flat, right)
  // World-aligned, so neighbouring faces share one pattern.
  const metres = (point: Triple): Corner => [dot(point, right), dot(point, up)]
  const wide = Math.max(Math.hypot(...minus(b, a)), Math.hypot(...minus(c, d)))
  const tall = Math.max(Math.hypot(...minus(d, a)), Math.hypot(...minus(c, b)))
  const columns = Math.max(1, Math.ceil(wide / cell)),
    rows = Math.max(1, Math.ceil(tall / cell))
  const part = partFor(finish)
  const at = (u: number, v: number) => mixed(mixed(a, b, u), mixed(d, c, u), v)
  const normalAt = (u: number, v: number) =>
    normals ? unit(mixed(mixed(normals[0], normals[1], u), mixed(normals[3], normals[2], u), v)) : flat
  const uvAt = (u: number, v: number): Corner => {
    if (!options.uv) return metres(at(u, v))
    const [first, second, third, fourth] = options.uv
    const blend = (axis: 0 | 1) =>
      (first[axis] * (1 - u) + second[axis] * u) * (1 - v) + (fourth[axis] * (1 - u) + third[axis] * u) * v
    return [blend(0), blend(1)]
  }
  for (let column = 0; column < columns; column += 1)
    for (let row = 0; row < rows; row += 1) {
      const low = column / columns,
        high = (column + 1) / columns,
        under = row / rows,
        over = (row + 1) / rows
      const four = [
        [low, under],
        [high, under],
        [high, over],
        [low, over],
      ] as const
      for (const three of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        const chosen = three.map((index) => four[index]!)
        const points = chosen.map(([u, v]) => at(u, v))
        // A pinched quad has one empty half.
        if (Math.hypot(...cross(minus(points[1]!, points[0]!), minus(points[2]!, points[0]!))) < 1e-9) continue
        triangle(
          part,
          points,
          chosen.map(([u, v]) => normalAt(u, v)),
          right,
          chosen.map(([u, v]) => uvAt(u, v)),
        )
      }
    }
  if (blocks) for (const point of [a, b, c, a, c, d]) sheet.blockers.push(...point)
}

type BoxOptions = {
  cell?: number
  /** Cuts the edges, so they catch the light. */
  bevel?: number
  blocks?: boolean
  solid?: boolean | 'props'
  /** Leaves out the face that sits on something. */
  bottom?: boolean
  /** Tilts about the frame's own right. Positive leans the top outwards. */
  lean?: number
}
export function box(finish: Finish, frame: Frame, centre: Triple, size: Triple, options: BoxOptions = {}) {
  const half = size.map((value) => value / 2) as [number, number, number]
  const big = Math.min(...size) > 0.25 && Math.max(...size) > 0.8
  const { cell = 1.4, blocks = big, solid = false, bottom = true, lean = 0 } = options
  const bevel = Math.min(options.bevel ?? (Math.min(...size) > 0.05 ? 0.012 : 0), ...half.map((value) => value * 0.6))
  const cosine = Math.cos(lean),
    sine = Math.sin(lean)
  const world = (point: Triple) => {
    const up = point[1] * cosine - point[2] * sine,
      front = point[1] * sine + point[2] * cosine
    return place(frame, [centre[0] + point[0], centre[1] + up, centre[2] + front])
  }
  for (const axis of [0, 1, 2] as const) {
    const across = axis === 0 ? 2 : 0,
      along = axis === 1 ? 2 : 1
    for (const sign of [-1, 1]) {
      if (axis === 1 && sign < 0 && !bottom) continue
      const corner = (u: number, v: number, drop: number): Triple => {
        const point: [number, number, number] = [0, 0, 0]
        point[axis] = sign * (half[axis] - drop)
        point[across] = u * (half[across] - bevel + drop)
        point[along] = v * (half[along] - bevel + drop)
        return world(point)
      }
      const flip = (axis === 2 ? sign : -sign) as 1 | -1
      const face = (flip > 0
        ? [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ]
        : [
            [1, -1],
            [-1, -1],
            [-1, 1],
            [1, 1],
          ]) as unknown as [Corner, Corner, Corner, Corner]
      quad(finish, face.map(([u, v]) => corner(u, v, 0)) as never, { cell, blocks })
    }
  }
  if (bevel) chamfer(finish, half, bevel, world, bottom)
  if (solid) solidBox(frame, centre, size, solid === 'props' ? 'props' : 'world')
}

function chamfer(finish: Finish, half: Triple, bevel: number, world: (point: Triple) => Triple, bottom: boolean) {
  const inner = half.map((value) => value - bevel) as [number, number, number]
  for (const axis of [0, 1, 2] as const) {
    const first = ((axis + 1) % 3) as 0 | 1 | 2,
      second = ((axis + 2) % 3) as 0 | 1 | 2
    for (const one of [-1, 1])
      for (const two of [-1, 1]) {
        if (!bottom && ((first === 1 && one < 0) || (second === 1 && two < 0))) continue
        const point = (end: number, wide: boolean): Triple => {
          const result: [number, number, number] = [0, 0, 0]
          result[axis] = end * inner[axis]
          result[first] = one * (wide ? half[first] : inner[first])
          result[second] = two * (wide ? inner[second] : half[second])
          return world(result)
        }
        const loop = [point(-1, true), point(1, true), point(1, false), point(-1, false)]
        quad(finish, (one * two > 0 ? [loop[0], loop[3], loop[2], loop[1]] : loop) as never, { cell: 6 })
      }
  }
  // The eight corner triangles are smaller than a pixel at any distance the camera allows, so they stay open.
}

export function solidBox(frame: Frame, centre: Triple, size: Triple, layer: Solid['layer'] = 'world') {
  const [x, y, z] = place(frame, centre)
  const [wide, , deep] = turned(frame, size).map(Math.abs) as [number, number, number]
  sheet.solids.push({ centre3D: { x, y, z }, size3D: { x: wide, y: size[1], z: deep }, layer })
}

/** Spins a profile of radius and height around the upright through `centre`. */
export function lathe(
  finish: Finish,
  frame: Frame,
  centre: Triple,
  profile: readonly Corner[],
  segments = 14,
  blocks = false,
) {
  for (let step = 0; step < profile.length - 1; step += 1) {
    const [near, low] = profile[step]!,
      [far, high] = profile[step + 1]!
    const slope = unit([high - low, near - far, 0])
    for (let segment = 0; segment < segments; segment += 1) {
      const from = (segment / segments) * Math.PI * 2,
        to = ((segment + 1) / segments) * Math.PI * 2
      const point = (angle: number, radius: number, height: number) =>
        place(frame, [centre[0] + Math.sin(angle) * radius, centre[1] + height, centre[2] + Math.cos(angle) * radius])
      const normal = (angle: number) =>
        turned(frame, [Math.sin(angle) * slope[0], slope[1], Math.cos(angle) * slope[0]])
      const round = Math.max(near, far)
      quad(finish, [point(from, near, low), point(to, near, low), point(to, far, high), point(from, far, high)], {
        normals: [normal(from), normal(to), normal(to), normal(from)],
        uv: [
          [from * round, low],
          [to * round, low],
          [to * round, high],
          [from * round, high],
        ],
        blocks,
      })
    }
  }
}

/** A round pipe through a list of points. */
export function tube(
  finish: Finish,
  frame: Frame,
  path: readonly Triple[],
  radius: number | ((share: number) => number),
  segments = 8,
  closed = false,
) {
  const points = path.map((point) => place(frame, point))
  const count = points.length
  const size = typeof radius === 'number' ? () => radius : radius
  let side: Triple | undefined
  let run = 0
  const rings = points.map((point, index) => {
    const before = points[closed ? (index + count - 1) % count : Math.max(0, index - 1)]!
    const after = points[closed ? (index + 1) % count : Math.min(count - 1, index + 1)]!
    const ahead = unit(minus(after, before))
    const flat = side && Math.abs(dot(side, ahead)) > 0.95 ? cross(side, unit(minus(point, before))) : side
    const seed: Triple = flat ?? (Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])
    side = unit(add(seed, ahead, -dot(seed, ahead)))
    const other = cross(ahead, side)
    if (index) run += Math.hypot(...minus(point, points[index - 1]!))
    const spokes = Array.from({ length: segments + 1 }, (_, spoke): Triple => {
      const angle = (spoke / segments) * Math.PI * 2
      return add(
        [side![0] * Math.cos(angle), side![1] * Math.cos(angle), side![2] * Math.cos(angle)],
        other,
        Math.sin(angle),
      )
    })
    return { point, spokes, run, radius: size(index / Math.max(1, count - 1)) }
  })
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const one = rings[index]!,
      two = rings[(index + 1) % count]!
    for (let spoke = 0; spoke < segments; spoke += 1) {
      const a = one.spokes[spoke]!,
        b = one.spokes[spoke + 1]!,
        c = two.spokes[spoke + 1]!,
        d = two.spokes[spoke]!
      const wide = one.radius * Math.PI * 2
      quad(
        finish,
        [
          add(one.point, a, one.radius),
          add(one.point, b, one.radius),
          add(two.point, c, two.radius),
          add(two.point, d, two.radius),
        ],
        {
          normals: [a, b, c, d],
          uv: [
            [(spoke / segments) * wide, one.run],
            [((spoke + 1) / segments) * wide, one.run],
            [((spoke + 1) / segments) * wide, two.run],
            [(spoke / segments) * wide, two.run],
          ],
        },
      )
    }
  }
}

/** Shades what is near it without being drawn. */
export function blocker(a: Triple, b: Triple, c: Triple, d: Triple) {
  for (const point of [a, b, c, a, c, d]) sheet.blockers.push(...point)
}

/** A thin sheet that shows from both sides. The two skins stand apart, since the renderer draws the back of each as well. */
export function leaf(finish: Finish, corners: readonly [Triple, Triple, Triple, Triple], options: QuadOptions = {}) {
  const [a, b, c, d] = corners
  const face = unit(cross(minus(c, a), minus(d, b)))
  const skin = (corner: Triple, apart: number) => add(corner, face, apart)
  quad(finish, [skin(a, 0.006), skin(b, 0.006), skin(c, 0.006), skin(d, 0.006)], options)
  const { normals } = options
  quad(finish, [skin(b, -0.006), skin(a, -0.006), skin(d, -0.006), skin(c, -0.006)], {
    ...options,
    ...(normals && {
      normals: [normals[1], normals[0], normals[3], normals[2]].map((normal) => [
        -normal[0],
        -normal[1],
        -normal[2],
      ]) as never,
    }),
  })
}
