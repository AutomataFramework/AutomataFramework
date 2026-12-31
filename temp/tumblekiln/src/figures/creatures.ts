// The small moving things: crocks, lids, beads, bellows and jar shards.
import type { Vector3D } from '@automataframework/core'
import { type Joint, type Pull, hex, mixed, shaper } from './shape.ts'

const v = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
const only = (one: number): Pull => [[one, 1]]
const paint = {
  plum: hex('#5b2a78'),
  violet: hex('#8f4fc0'),
  milk: hex('#fbf6e8'),
  lime: hex('#d8f25a'),
  ink: hex('#1a1226'),
  teal: hex('#149c9a'),
  foam: hex('#cff6ee'),
  lemon: hex('#ffc400'),
  cream: hex('#ffe45c'),
  cobalt: hex('#2a62e0'),
  leather: hex('#a4573c'),
  brass: hex('#ffe08a'),
}
type Shaper = ReturnType<typeof shaper>
/** Angry eyes that look along +X and towards the camera. */
function glare(made: Shaper, at: Vector3D, size: number, pull: Pull) {
  for (const side of [-1, 1]) {
    const middle = v(at.x, at.y, at.z + side * size * 0.95)
    made.ball(
      middle,
      v(size * 0.55, size, size * 0.72),
      pull,
      (_, _up, way) => {
        if (way.y > 0.42 + way.z * side * 0.5) return paint.ink
        return way.x > 0.72 && Math.abs(way.y + 0.1) < 0.42 ? paint.ink : paint.lime
      },
      18,
      14,
    )
  }
}

export const crockJoints: readonly Joint[] = [
  { name: 'pot', parent: -1, at: [0, 0.22, 0] },
  { name: 'lid', parent: 0, at: [-0.2, 0.98, 0] },
  { name: 'foot-far', parent: -1, at: [0, 0.2, -0.17] },
  { name: 'foot-near', parent: -1, at: [0, 0.2, 0.17] },
]
/** A cross little jug on two feet. */
export function crockMesh() {
  const made = shaper()
  const rows = [
    [0.14, 0.02],
    [0.14, 0.26],
    [0.22, 0.37],
    [0.36, 0.47],
    [0.52, 0.5],
    [0.68, 0.46],
    [0.82, 0.35],
    [0.9, 0.29],
    [0.96, 0.34],
    [0.99, 0.35],
  ] as const
  made.pot(
    v(0, 0, 0),
    rows,
    () => only(0),
    (across, along) => {
      if (along > 0.86) return paint.milk
      if (along > 0.42 && along < 0.55) return Math.abs(((across * 11) % 1) - 0.5) < 0.24 ? paint.milk : paint.violet
      return along < 0.25 ? paint.violet : paint.plum
    },
    26,
  )
  made.pot(
    v(0, 0.97, 0),
    [
      [0, 0.38],
      [0.04, 0.38],
      [0.1, 0.26],
      [0.15, 0.1],
      [0.17, 0.05],
      [0.2, 0.09],
      [0.27, 0.09],
      [0.31, 0.02],
    ],
    () => only(1),
    (_, along) => (along < 0.2 ? paint.milk : paint.violet),
    22,
  )
  glare(made, v(0.4, 0.66, 0.02), 0.15, only(0))
  // One handle at the back.
  const ring = Array.from({ length: 11 }, (_, index) => {
    const turn = Math.PI * (0.42 + (index / 10) * 1.16)
    return {
      at: v(-0.38 + Math.cos(turn) * 0.24, 0.6 + Math.sin(turn) * 0.23, 0),
      wide: 0.055,
      high: 0.055,
      pull: only(0),
    }
  })
  made.tube(ring, () => paint.milk, 10)
  for (const [one, side] of [
    [2, -1],
    [3, 1],
  ] as const)
    made.ball(v(0.06, 0.09, side * 0.17), v(0.19, 0.1, 0.12), only(one), () => paint.ink, 14, 10)
  return made.build()
}

export const lidJoints: readonly Joint[] = [
  { name: 'lid', parent: -1, at: [0, 0, 0] },
  { name: 'wing-far', parent: 0, at: [0, 0.1, -0.5] },
  { name: 'wing-near', parent: 0, at: [0, 0.1, 0.5] },
]
/** A flying pot lid with two paddles. */
export function lidMesh() {
  const made = shaper()
  made.pot(
    v(0, 0, 0),
    [
      [-0.16, 0.02],
      [-0.14, 0.36],
      [-0.03, 0.6],
      [0.03, 0.62],
      [0.08, 0.58],
      [0.24, 0.44],
      [0.36, 0.2],
      [0.4, 0.1],
      [0.46, 0.14],
      [0.56, 0.13],
      [0.62, 0.02],
    ],
    () => only(0),
    (_, along) => (along > 0.18 && along < 0.46 ? paint.foam : along > 0.68 ? paint.foam : paint.teal),
    28,
  )
  glare(made, v(0.5, 0.16, 0.0), 0.14, only(0))
  for (const [one, side] of [
    [1, -1],
    [2, 1],
  ] as const)
    made.ball(v(-0.05, 0.12, side * 0.82), v(0.2, 0.035, 0.32), only(one), () => paint.foam, 14, 8)
  return made.build()
}

export const oneJoint: readonly Joint[] = [{ name: 'all', parent: -1, at: [0, 0, 0] }]
/** A fat glass bead with a turn of blue in it. */
export function beadMesh() {
  const made = shaper()
  made.grid(26, 14, (column, row) => {
    const [round, tilt] = [(column / 26) * Math.PI * 2, (row / 14) * Math.PI * 2]
    const far = 0.23 + Math.cos(tilt) * 0.115
    const swirl = Math.sin(round * 5 + tilt)
    return {
      at: v(Math.cos(round) * far, Math.sin(round) * far, -Math.sin(tilt) * 0.13),
      normal: v(Math.cos(round) * Math.cos(tilt), Math.sin(round) * Math.cos(tilt), -Math.sin(tilt)),
      pull: only(0),
      colour: swirl > 0.86 ? paint.cobalt : mixed(paint.lemon, paint.cream, 0.5 + 0.5 * Math.cos(tilt * 2 + 1)),
    }
  })
  return made.build()
}
export const bellowsJoints: readonly Joint[] = [
  { name: 'base', parent: -1, at: [0, 0, 0] },
  { name: 'top', parent: -1, at: [0, 0, 0] },
]
/** A leather bag between two plates. Its top plate moves up and down. */
export function bellowsMesh() {
  const made = shaper()
  const tall = 0.62
  const folds = Array.from(
    { length: 13 },
    (_, index) => [0.14 + (index / 12) * (tall - 0.14), index % 2 ? 0.9 : 0.72] as const,
  )
  made.pot(
    v(0, 0, 0),
    folds,
    (up) => [
      [0, 1 - (up - 0.14) / (tall - 0.14)],
      [1, (up - 0.14) / (tall - 0.14)],
    ],
    (_, _along, _way, at) => mixed(paint.leather, paint.ink, Math.hypot(at.x, at.z) < 0.8 ? 0.55 : 0),
    26,
  )
  made.pot(
    v(0, 0, 0),
    [
      [tall, 0.9],
      [tall, 1.15],
      [tall + 0.06, 1.2],
      [tall + 0.12, 1.15],
      [tall + 0.15, 0.95],
      [tall + 0.15, 0.5],
      [tall + 0.16, 0.02],
    ],
    () => only(1),
    (_, along) => (along > 0.62 && along < 0.9 ? paint.cobalt : along > 0.9 ? paint.milk : paint.brass),
    30,
  )
  return made.build()
}
/** A curved piece of broken pot. */
export function shardMesh() {
  const made = shaper()
  made.grid(
    5,
    4,
    (column, row) => {
      const [x, y] = [column / 2.5 - 1, row / 2 - 1]
      const cut = 1 - Math.abs(y) * 0.45 + Math.sin(column * 3.1 + row) * 0.12
      return {
        at: v(x * 0.2 * cut, y * 0.17, (1 - x * x) * 0.06),
        pull: only(0),
        colour: y > 0.3 ? paint.milk : hex('#ffffff'),
      }
    },
    true,
  )
  return made.build()
}
