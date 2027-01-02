// What stands on the course and where: beads, crocks, lids, bellows, slicks, jars, lamps and the kiln.
import { type Vector3D, sine } from '@automataframework/core'
import { kilnX, metreAt, nodeAt, pathNamed, paths, startX } from './course.ts'

export type Bead = { x: number; y: number; z: number; taken: boolean }
export type Crock = { path: number; from: number; to: number; s: number; way: number; brokenAt: number }
export type Lid = { x: number; y: number; brokenAt: number }
export type Jar = { path: number; s: number; brokenAt: number }

const spot = (name: string, x: number) => {
  const path = pathNamed(name)
  return { path, s: metreAt(paths[path]!, x) }
}
const over = (path: number, s: number, lift: number): Vector3D => {
  const { at, up } = nodeAt(paths[path]!, s)
  return { x: at.x + up.x * lift, y: at.y + up.y * lift, z: at.z + up.z * lift }
}

/** Beads in a row just over a path. */
function row(name: string, x: number, count: number, apart = 2.2, lift = 0.9): Vector3D[] {
  const { path, s } = spot(name, x)
  return Array.from({ length: count }, (_, index) => over(path, s + index * apart, lift))
}
/** Beads along the line of a jump. */
function arc(from: readonly [number, number], to: readonly [number, number], high: number, count: number): Vector3D[] {
  return Array.from({ length: count }, (_, index) => {
    const share = index / (count - 1)
    return {
      x: from[0] + (to[0] - from[0]) * share,
      y: from[1] + (to[1] - from[1]) * share + high * 4 * share * (1 - share),
      z: 0,
    }
  })
}
function ring(name: string, which: number, count: number): Vector3D[] {
  const path = pathNamed(name)
  const { from, to } = paths[path]!.loops[which]!
  return Array.from({ length: count }, (_, index) =>
    over(path, from + ((index + 1.5) / (count + 2)) * (to - from), 0.9),
  )
}
const endOf = (name: string) => paths[pathNamed(name)]!.nodes.at(-1)!.at
const startOf = (name: string) => paths[pathNamed(name)]!.nodes[0]!.at

export function hangBeads(): Bead[] {
  const [leap, land] = [endOf('orchard'), startOf('potters')]
  const [last, home] = [endOf('terraces'), startOf('kiln yard')]
  const twist = paths[pathNamed('terraces')]!.twists[0]!
  const spots = [
    ...row('orchard', 14, 5),
    ...row('orchard', 38, 8, 2.6),
    ...row('orchard', 114, 5, 3),
    ...row('orchard wall', 108, 10, 2.8),
    ...ring('orchard', 0, 9),
    ...row('orchard', 206, 4, 2.6),
    ...row('long wall', 242, 13, 3),
    ...row('orchard', 262, 9, 3.4),
    ...arc([leap.x + 1, leap.y + 3], [land.x + 12, land.y - 1], 7, 9),
    ...row('potters', land.x + 12, 4),
    ...row('sill', startOf('sill').x + 6, 6),
    ...row('terraces', startOf('terraces').x + 4, 5),
    ...row('terraces', twist.x - 32, 5),
    ...Array.from({ length: 9 }, (_, index) =>
      over(pathNamed('terraces'), twist.from + ((index + 1) / 10) * (twist.to - twist.from), 0.9),
    ),
    ...row('terraces', 590, 6, 3),
    ...row('drying racks', 592, 12, 3),
    ...row('drying racks two', 646, 11, 3),
    ...row('terraces', 634, 6, 3),
    ...ring('terraces', 0, 7),
    ...ring('terraces', 1, 11),
    ...row('terraces', 776, 5),
    ...row('terraces', 850, 16, 4.6),
    ...arc([last.x + 2, last.y + 3], [home.x + 1, home.y + 6], 9, 10),
    ...row('kiln yard', home.x + 18, 8, 3),
  ]
  return spots.map((at) => Object.assign({}, at, { taken: false }))
}

const crock = (name: string, from: number, to: number): Crock => {
  const [start, end] = [spot(name, from), spot(name, to)]
  return { path: start.path, from: start.s, to: end.s, s: (start.s + end.s) / 2, way: -1, brokenAt: -1 }
}
export const setCrocks = (): Crock[] => [
  crock('orchard', 97, 109),
  crock('orchard', 183, 192),
  crock('orchard', 228, 238),
  crock('long wall', 246, 258),
  crock('potters', endOf('potters').x - 12, endOf('potters').x - 3),
  crock('terraces', startOf('terraces').x + 6, startOf('terraces').x + 15),
  crock('terraces', 482, 492),
  crock('terraces', 562, 572),
  crock('drying racks', 596, 610),
  crock('drying racks two', 646, 660),
  crock('terraces', 752, 760),
  crock('terraces', 812, 822),
  crock('kiln yard', startOf('kiln yard').x + 46, startOf('kiln yard').x + 58),
]
export const setLids = (): Lid[] => {
  const pit = endOf('potters')
  const last = endOf('terraces')
  return [
    ...[8, 17, 26].map((far, index) => ({ x: pit.x + far, y: pit.y + 3.4 + (index % 2) * 0.8 })),
    { x: 285, y: nodeAt(paths[pathNamed('long wall')]!, 60).at.y + 3.6 },
    { x: 636, y: endOf('drying racks').y + 3 },
    { x: last.x + 14, y: last.y + 6 },
  ].map((lid) => Object.assign({}, lid, { brokenAt: -1 }))
}
export const lidAt = ({ x, y }: Lid, tick: number): Vector3D => ({ x, y: y + sine(tick / 26 + x) * 0.35, z: 0 })

export const setJars = (): Jar[] =>
  [spot('orchard', 243), spot('terraces', 503), spot('terraces', 819)].map((one) =>
    Object.assign({}, one, { brokenAt: -1 }),
  )

/** Bellows throw the hero up. */
export const bellows = [
  { ...spot('orchard', 100), vx: 9, vy: 21 },
  { ...spot('orchard', 230), vx: 10, vy: 21.5 },
  { ...spot('sill', endOf('sill').x - 4), vx: 9, vy: 27 },
  { ...spot('terraces', 579), vx: 13, vy: 22 },
].map((one) => Object.assign({}, one, { at: nodeAt(paths[one.path]!, one.s).at }))
/** Fresh glaze that shoots the hero forwards. */
export const slicks = [
  spot('orchard', 149),
  spot('terraces', paths[pathNamed('terraces')]!.twists[0]!.x - 9),
  spot('terraces', paths[pathNamed('terraces')]!.loops[0]!.x - 17),
  spot('terraces', 838),
].map((one) => Object.assign({}, one, { long: 5 }))

export const lamps = [
  { ...spot('orchard', startX), x: startX },
  { ...spot('orchard', 218), x: 218 },
  { ...spot('potters', startOf('potters').x + 27), x: startOf('potters').x + 27 },
  { ...spot('terraces', 480), x: 480 },
  { ...spot('terraces', 569), x: 569 },
  { ...spot('terraces', 802), x: 802 },
]
/** How far past the finish and behind the path the great kiln stands. */
export const kilnAside = 4.6
export const kilnDeep = -11.5
export const kiln = {
  ...spot('kiln yard', kilnX),
  at: nodeAt(paths[pathNamed('kiln yard')]!, spot('kiln yard', kilnX).s).at,
}
/** Ticks after she reaches the kiln yard: she draws her arm back, lets go, the ember lands, and the run is won. */
export const homecoming = { winds: 84, throws: 112, lands: 162, wins: 345 }
