// The course: chains of points that the hero runs along. A loop and a ribbon over a ceiling are ordinary stretches of the chain.
import { type Vector3D, clamp, cosine, lerp, normalize3D, sine } from '@automataframework/core'

/** Every place here is in path space: x along the course, y up and z towards the camera. */
export type Node = { s: number; at: Vector3D; way: Vector3D; up: Vector3D }
/** A loop on a path. `from`, `top` and `to` are metres along it. */
type Loop = { from: number; top: number; to: number; x: number; y: number; radius: number }
type Twist = { from: number; to: number; x: number; y: number; long: number }
export type Path = {
  name: string
  kind: 'ridge' | 'high'
  nodes: Node[]
  length: number
  loops: Loop[]
  twists: Twist[]
}
type Raw = { x: number; y: number; z: number; up?: Vector3D }

const pace = 0.5
const turn = Math.PI * 2
const ease = (share: number) => share * share * (3 - 2 * share)
/** How far apart the way in and the way out of a loop are, so that they pass side by side. */
const lane = 1.75
const twistRadius = 2.6

const steps = (long: number) => Math.max(2, Math.round(long / pace))
function builder(name: string, kind: Path['kind'], x: number, y: number) {
  const raw: Raw[] = [{ x, y, z: 0 }]
  const loops: { from: number; top: number; to: number; x: number; y: number; radius: number }[] = []
  const twists: { from: number; to: number; x: number; y: number; long: number }[] = []
  /** Adds a stretch `dx` long, whose height and depth follow two curves from 0 to 1. */
  function stretch(dx: number, height: (share: number) => number, depth: (share: number) => number = () => 0) {
    const from = raw.at(-1)!
    const count = steps(dx)
    for (let step = 1; step <= count; step++) {
      const share = step / count
      raw.push({ x: from.x + dx * share, y: from.y + height(share), z: depth(share) })
    }
    return made
  }
  const made = {
    flat: (dx: number) => stretch(dx, () => 0),
    hill: (dx: number, dy: number) => stretch(dx, (share) => dy * ease(share)),
    /** Ends on its steepest part, so the hero leaves the ground there. */
    launch: (dx: number, dy: number) => stretch(dx, (share) => dy * share * share),
    /** Begins steep and flattens out. */
    landing: (dx: number, dy: number) => stretch(dx, (share) => dy * (2 * share - share * share)),
    loop(radius: number, run = 12) {
      stretch(
        run,
        () => 0,
        (share) => lane * ease(share),
      )
      const { x: middle, y: foot } = raw.at(-1)!
      const from = raw.length - 1
      const count = steps(turn * radius)
      for (let step = 1; step <= count; step++) {
        const share = step / count
        raw.push({
          x: middle + radius * sine(share * turn),
          y: foot + radius * (1 - cosine(share * turn)),
          z: lane * (1 - 2 * share),
        })
      }
      loops.push({ from, top: from + Math.round(count / 2), to: from + count, x: middle, y: foot, radius })
      return stretch(
        run,
        () => 0,
        (share) => -lane * (1 - ease(share)),
      )
    },
    twist(long: number) {
      const { x: start, y: foot } = raw.at(-1)!
      const from = raw.length - 1
      const count = steps(long * 1.1)
      for (let step = 1; step <= count; step++) {
        const share = step / count
        // Up the far wall, over the ceiling and back down it, so the ribbon never comes between her and the camera.
        const angle = (Math.min(1, ease(clamp(share / 0.44)), ease(clamp((1 - share) / 0.44))) * turn) / 2
        raw.push({
          x: start + long * share,
          y: foot + twistRadius * (1 - cosine(angle)),
          z: -twistRadius * sine(angle),
          up: { x: 0, y: cosine(angle), z: sine(angle) },
        })
      }
      twists.push({ from, to: from + count, x: start, y: foot, long })
      return made
    },
    end(): Path {
      const nodes: Node[] = []
      let s = 0
      for (const [index, { x: across, y: high, z, up }] of raw.entries()) {
        const before = raw[Math.max(index - 1, 0)]!
        const after = raw[Math.min(index + 1, raw.length - 1)]!
        if (index) s += distance(raw[index - 1]!, raw[index]!)
        const way = normalize3D({ x: after.x - before.x, y: after.y - before.y, z: after.z - before.z })
        const flat = normalize3D({ x: -way.y, y: way.x, z: 0 })
        nodes.push({ s, at: { x: across, y: high, z }, way, up: up ?? flat })
      }
      const metre = (index: number) => nodes[index]!.s
      return {
        name,
        kind,
        nodes,
        length: s,
        loops: loops.map((one) =>
          Object.assign({}, one, { from: metre(one.from), top: metre(one.top), to: metre(one.to) }),
        ),
        twists: twists.map((one) => Object.assign({}, one, { from: metre(one.from), to: metre(one.to) })),
      }
    },
  }
  return made
}
function distance(a: Raw, b: Raw) {
  const [x, y, z] = [a.x - b.x, a.y - b.y, a.z - b.z]
  return Math.sqrt(x * x + y * y + z * z)
}
const lastOf = (path: Path) => path.nodes.at(-1)!.at

const orchard = builder('orchard', 'ridge', -30, 0)
  .flat(56)
  .hill(44, -9)
  .hill(26, 4)
  .flat(14)
  .hill(36, -10)
  .flat(10)
  .loop(6.2)
  .flat(12)
  .hill(34, 8)
  .flat(22)
  .hill(60, -18)
  .flat(6)
  .launch(22, 8)
  .end()
const potters = builder('potters', 'ridge', lastOf(orchard).x + 17, lastOf(orchard).y - 5)
  .landing(24, -7)
  .flat(20)
  .end()
const sill = builder('sill', 'ridge', lastOf(potters).x + 3, lastOf(potters).y - 9)
  .flat(28)
  .end()
const terraces = builder('terraces', 'ridge', lastOf(potters).x + 34, lastOf(potters).y)
  .flat(16)
  .hill(30, 6)
  .flat(40)
  .twist(42)
  .flat(14)
  .hill(26, -7)
  .hill(18, 5)
  .hill(26, -8)
  .hill(18, 5)
  .hill(30, -10)
  .flat(8)
  .loop(5.6)
  .loop(7.8)
  .flat(12)
  .hill(40, 10)
  .flat(24)
  .hill(110, -38)
  .flat(8)
  .launch(26, 10)
  .end()
const kilnYard = builder('kiln yard', 'ridge', lastOf(terraces).x + 34, lastOf(terraces).y - 14)
  .landing(40, -12)
  .flat(74)
  .end()

/** The first place on a path that is `x` metres along the course. */
export function metreAt(path: Path, x: number) {
  const found = path.nodes.findIndex((node) => node.at.x >= x)
  return found < 0 ? path.length : path.nodes[found]!.s
}
const heightOf = (path: Path, x: number) => nodeAt(path, metreAt(path, x)).at.y

const highRoads = [
  builder('orchard wall', 'high', 104, heightOf(orchard, 100) + 5.6)
    .flat(18)
    .hill(24, -3)
    .end(),
  builder('long wall', 'high', 236, heightOf(orchard, 236) + 6)
    .flat(26)
    .hill(26, -5)
    .end(),
  builder('drying racks', 'high', 588, heightOf(terraces, 576) + 5.4)
    .flat(26)
    .hill(18, -2)
    .end(),
  builder('drying racks two', 'high', 642, heightOf(terraces, 576) + 3)
    .flat(20)
    .hill(20, -4)
    .end(),
] as const

export const paths: readonly Path[] = [orchard, potters, sill, terraces, kilnYard, ...highRoads]
export const pathNamed = (name: string) => paths.findIndex((path) => path.name === name)
export const startX = 0
export const kilnX = lastOf(kilnYard).x - 30
export const courseEnd = lastOf(kilnYard).x

/** The place `s` metres along a path. */
export function nodeAt({ nodes, length }: Path, s: number): Node {
  const metre = clamp(s, 0, length)
  let low = 0
  let high = nodes.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (nodes[middle]!.s <= metre) low = middle
    else high = middle
  }
  const [from, to] = [nodes[low]!, nodes[high]!]
  const share = (metre - from.s) / (to.s - from.s)
  const mix = (a: Vector3D, b: Vector3D) => ({
    x: lerp(a.x, b.x, share),
    y: lerp(a.y, b.y, share),
    z: lerp(a.z, b.z, share),
  })
  return {
    s: metre,
    at: mix(from.at, to.at),
    way: normalize3D(mix(from.way, to.way)),
    up: normalize3D(mix(from.up, to.up)),
  }
}

const cell = 4
export type Step = { path: number; from: Node; to: Node }
const near = new Map<number, Step[]>()
for (const [path, { nodes }] of paths.entries())
  for (let index = 1; index < nodes.length; index++) {
    const step = { path, from: nodes[index - 1]!, to: nodes[index]! }
    const key = Math.floor(step.from.at.x / cell)
    near.set(key, [...(near.get(key) ?? []), step])
  }
/** Every piece of path within a few metres of a place. */
export const stepsNear = (x: number) => [-1, 0, 1].flatMap((side) => near.get(Math.floor(x / cell) + side) ?? [])

/** Far below the lowest path near a place. Anything that falls past it is lost. */
const deeps = Array.from({ length: Math.ceil(courseEnd / 10) + 6 }, (_, index) => {
  const x = index * 10 - 30
  let low = Infinity
  for (const { nodes } of paths) for (const { at } of nodes) if (Math.abs(at.x - x) < 34) low = Math.min(low, at.y)
  return low - 13
})
export const deepAt = (x: number) => deeps[clamp(Math.round((x + 30) / 10), 0, deeps.length - 1)]!

/** The course bends gently from side to side. Only pictures know: this turns path space into world space. */
const bendWave = 620
const bendTurn = 0.34
export const headingAt = (x: number) => bendTurn * sine((x / bendWave) * turn)
const bendFrom = -900
const bends: { x: number; z: number }[] = [{ x: 0, z: 0 }]
for (let x = bendFrom; x < courseEnd + 1400; x++) {
  const heading = headingAt(x + 0.5)
  const last = bends.at(-1)!
  bends.push({ x: last.x + cosine(heading), z: last.z - sine(heading) })
}
export function place3D(x: number, y: number, z: number): Vector3D {
  const place = clamp(x - bendFrom, 0, bends.length - 2)
  const index = Math.floor(place)
  const [from, to] = [bends[index]!, bends[index + 1]!]
  const heading = headingAt(x)
  return {
    x: lerp(from.x, to.x, place - index) + sine(heading) * z,
    y,
    z: lerp(from.z, to.z, place - index) + cosine(heading) * z,
  }
}
/** Turns a direction in path space into the world. */
export function turn3D(x: number, { x: across, y, z }: Vector3D): Vector3D {
  const heading = headingAt(x)
  const [c, n] = [cosine(heading), sine(heading)]
  return { x: across * c + z * n, y, z: z * c - across * n }
}
