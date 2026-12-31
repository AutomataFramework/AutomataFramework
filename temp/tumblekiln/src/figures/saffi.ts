// Saffi, a young pangolin on two legs. She looks along +X, and the camera is on her +Z side.
import { type Vector3D, clamp } from '@automataframework/core'
import { type Colour, type Joint, type Look, type Pull, between, hex, mixed, shaper, unit } from './shape.ts'

/** How much longer her legs are than the drawing below, which keeps every other number in one set of proportions. */
const longer = 0.17
const raised = (y: number, leg: boolean) => y + longer * (leg ? clamp((y - 0.09) / 0.37) : 1)
const legs = new Set([7, 8, 9, 10, 11, 12])
const drawn: readonly Joint[] = [
  { name: 'hips', parent: -1, at: [0, 0.5, 0] },
  { name: 'chest', parent: 0, at: [0, 0.68, 0] },
  { name: 'head', parent: 1, at: [0.03, 0.96, 0] },
  { name: 'arm-far', parent: 1, at: [0.02, 0.84, -0.17] },
  { name: 'fore-far', parent: 3, at: [0.02, 0.64, -0.22] },
  { name: 'arm-near', parent: 1, at: [0.02, 0.84, 0.17] },
  { name: 'fore-near', parent: 5, at: [0.02, 0.64, 0.22] },
  { name: 'thigh-far', parent: 0, at: [0, 0.46, -0.115] },
  { name: 'shin-far', parent: 7, at: [0.02, 0.27, -0.125] },
  { name: 'foot-far', parent: 8, at: [0, 0.08, -0.125] },
  { name: 'thigh-near', parent: 0, at: [0, 0.46, 0.115] },
  { name: 'shin-near', parent: 10, at: [0.02, 0.27, 0.125] },
  { name: 'foot-near', parent: 11, at: [0, 0.08, 0.125] },
  { name: 'tail-1', parent: 0, at: [-0.12, 0.48, 0] },
  { name: 'tail-2', parent: 13, at: [-0.31, 0.42, 0] },
  { name: 'tail-3', parent: 14, at: [-0.5, 0.37, 0] },
  { name: 'tail-4', parent: 15, at: [-0.69, 0.34, 0] },
  { name: 'tail-5', parent: 16, at: [-0.87, 0.32, 0] },
  ...[0, 1].flatMap((which): Joint[] =>
    Array.from({ length: 6 }, (_, index) => ({
      name: `scarf-${which}-${index}`,
      parent: index ? 17 + which * 6 + index : 1,
      at: [-0.09 - index * 0.19, 0.97, which ? 0.07 : -0.03],
    })),
  ),
]
export const joints: readonly Joint[] = drawn.map(({ name, parent, at: [x, y, z] }, index) => ({
  name,
  parent,
  at: [x, raised(y, legs.has(index)), z],
}))
export const joint = {
  hips: 0,
  chest: 1,
  head: 2,
  armFar: 3,
  foreFar: 4,
  armNear: 5,
  foreNear: 6,
  thighFar: 7,
  shinFar: 8,
  footFar: 9,
  thighNear: 10,
  shinNear: 11,
  footNear: 12,
  tail: 13,
  scarf: 18,
} as const

const paint = {
  gold: hex('#ff8a0a'),
  flame: hex('#e0360c'),
  ember: hex('#b02410'),
  cream: hex('#ffe2b0'),
  blush: hex('#f6c79a'),
  cobalt: hex('#1d4fe0'),
  deep: hex('#1433a0'),
  milk: hex('#fbfaf2'),
  ink: hex('#1c1626'),
  claw: hex('#5b3a34'),
}
const v = (x: number, y: number, z: number): Vector3D => ({ x, y, z })
const only = (one: number): Pull => [[one, 1]]
const flat = (colour: Colour) => () => colour
type Shaper = ReturnType<typeof shaper>

function trunk(made: Shaper) {
  const rows = [
    [0.36, -0.01, 0.06, 0.07],
    [0.4, -0.01, 0.13, 0.145],
    [0.47, -0.015, 0.185, 0.19],
    [0.56, -0.01, 0.2, 0.2],
    [0.66, 0, 0.19, 0.19],
    [0.76, 0.01, 0.165, 0.175],
    [0.85, 0.015, 0.14, 0.155],
    [0.92, 0.02, 0.105, 0.115],
    [0.98, 0.025, 0.08, 0.085],
    [1.04, 0.03, 0.07, 0.07],
  ] as const
  made.grid(22, rows.length - 1, (column, row) => {
    const [y, x, wide, near] = rows[row]!
    const turn = (column / 22) * Math.PI * 2
    const [across, out] = [Math.sin(turn), Math.cos(turn)]
    return {
      at: v(x + across * wide, y, out * near),
      pull: between(0, 1, (y - 0.5) / 0.2),
      colour: mixed(paint.flame, paint.cream, (across - 0.5) * 9),
    }
  })
  // Scales down the back and round the flanks, laid from the bottom up so each row covers the next one's roots.
  for (let row = 0; row < 7; row++) {
    const y = 0.5 + row * 0.072
    const [wide, near, x] = [0.2 - Math.abs(row - 1) * 0.013, 0.2 - Math.abs(row - 1) * 0.011, 0]
    const count = 7 - (row > 4 ? 1 : 0)
    for (let index = 0; index < count; index++) {
      const turn = Math.PI * 1.5 + ((index + (row % 2) * 0.5) / (count - 0.5) - 0.5) * 2.75
      const out = unit(v(Math.sin(turn), 0.12, Math.cos(turn)))
      made.scale(
        v(x + Math.sin(turn) * wide, y + 0.03, Math.cos(turn) * near),
        out,
        unit(v(out.x * 0.25, -1, out.z * 0.25)),
        0.15,
        0.072,
        between(0, 1, (y - 0.5) / 0.2),
        [paint.gold, paint.flame],
      )
    }
  }
}

const faceLook: Look = (_, along, way, at) => {
  if (along > 0.86) return paint.ink
  // A cream face under a scaled cap.
  const cap = way.y * 0.9 - (at.x - 0.07) * 2.6
  return mixed(paint.cream, paint.flame, cap * 5)
}
function skull(made: Shaper) {
  const rows = [
    [-0.235, 1.185, 0.02, 0.02],
    [-0.215, 1.19, 0.09, 0.09],
    [-0.15, 1.2, 0.175, 0.175],
    [-0.05, 1.21, 0.225, 0.23],
    [0.05, 1.205, 0.225, 0.235],
    [0.14, 1.19, 0.19, 0.2],
    [0.22, 1.165, 0.14, 0.145],
    [0.31, 1.14, 0.1, 0.1],
    [0.41, 1.12, 0.077, 0.077],
    [0.5, 1.11, 0.06, 0.06],
    [0.545, 1.11, 0.04, 0.04],
    [0.555, 1.11, 0.004, 0.004],
  ] as const
  made.tube(
    rows.map(([x, y, high, wide]) => ({ at: v(x, y, 0), wide, high, pull: only(joint.head) })),
    faceLook,
    20,
  )
  for (let row = 0; row < 5; row++) {
    const x = -0.17 + row * 0.068
    const reach = Math.sqrt(Math.max(1 - ((x + 0.0) / 0.25) ** 2, 0.1)) * 0.235
    const count = row === 4 ? 4 : 6
    for (let index = 0; index < count; index++) {
      const turn = ((index + (row % 2) * 0.5) / (count - 0.5) - 0.5) * (2.7 - row * 0.34)
      const out = unit(v((x - 0.02) * 2, Math.cos(turn), Math.sin(turn)))
      made.scale(
        v(x + 0.05, 1.205 + Math.cos(turn) * reach, Math.sin(turn) * reach),
        out,
        unit(v(-1, -0.25 * Math.cos(turn) - 0.15, Math.sin(turn) * 0.12)),
        0.15,
        0.07,
        only(joint.head),
        [paint.gold, paint.flame],
      )
    }
  }
  for (const side of [-1, 1]) {
    // Big eyes that look ahead and a little towards the camera.
    const middle = v(0.142, 1.235, side * 0.142)
    const ahead = unit(v(0.78, 0.02, side * 0.62))
    made.ball(
      middle,
      v(0.082, 0.12, 0.08),
      only(joint.head),
      (_, _up, way) => {
        const near = way.x * ahead.x + way.y * ahead.y + way.z * ahead.z
        if (near > 0.97) return paint.ink
        if (near > 0.74) return near > 0.9 ? paint.ink : paint.deep
        return paint.milk
      },
      26,
      20,
    )
    made.ball(
      v(0.142 + ahead.x * 0.075, 1.285, side * 0.142 + ahead.z * 0.075),
      v(0.022, 0.028, 0.022),
      only(joint.head),
      flat(paint.milk),
      8,
      6,
    )
    // A brow and a rosy cheek.
    made.ball(v(0.13, 1.365, side * 0.14), v(0.095, 0.026, 0.07), only(joint.head), flat(paint.ember), 12, 8)
    made.ball(v(0.2, 1.13, side * 0.128), v(0.04, 0.026, 0.02), only(joint.head), flat(hex('#ff9f7e')), 10, 6)
    made.ball(
      v(-0.03, 1.2, side * 0.235),
      v(0.05, 0.062, 0.022),
      only(joint.head),
      (_, _up, way) => (way.z * side > 0.75 ? paint.blush : paint.flame),
      12,
      8,
    )
  }
}

function limbs(made: Shaper) {
  for (const [side, arm, fore, thigh, shin, foot] of [
    [-1, joint.armFar, joint.foreFar, joint.thighFar, joint.shinFar, joint.footFar],
    [1, joint.armNear, joint.foreNear, joint.thighNear, joint.shinNear, joint.footNear],
  ] as const) {
    const z = (far: number) => side * far
    made.tube(
      [
        { at: v(0.02, 0.89, z(0.1)), wide: 0.05, high: 0.05, pull: between(1, arm, 0.4) },
        { at: v(0.02, 0.84, z(0.165)), wide: 0.058, high: 0.058, pull: only(arm) },
        { at: v(0.02, 0.74, z(0.2)), wide: 0.05, high: 0.05, pull: only(arm) },
        { at: v(0.02, 0.65, z(0.22)), wide: 0.046, high: 0.046, pull: between(arm, fore, 0.5) },
        { at: v(0.02, 0.56, z(0.225)), wide: 0.043, high: 0.043, pull: only(fore) },
        { at: v(0.02, 0.48, z(0.225)), wide: 0.046, high: 0.046, pull: only(fore) },
      ],
      (_, along) => (along > 0.72 ? paint.cobalt : paint.cream),
      12,
    )
    made.ball(v(0.025, 0.425, z(0.225)), v(0.062, 0.07, 0.052), only(fore), flat(paint.cream), 14, 10)
    for (const claw of [-1, 0, 1])
      made.ball(v(0.045 + claw * 0.034, 0.365, z(0.232)), v(0.014, 0.034, 0.014), only(fore), flat(paint.claw), 8, 6)
    for (let row = 0; row < 3; row++)
      for (const across of [-0.5, 0.5])
        made.scale(
          v(0.02 + across * 0.05, 0.86 - row * 0.065, z(0.2 + row * 0.012)),
          unit(v(across * 0.7, 0.1, side)),
          unit(v(across * 0.1, -1, side * 0.2)),
          0.1,
          0.05,
          only(arm),
          [paint.gold, paint.flame],
        )
    made.tube(
      [
        { at: v(-0.01, 0.52, z(0.09)), wide: 0.08, high: 0.1, pull: between(0, thigh, 0.5) },
        { at: v(0, 0.46, z(0.12)), wide: 0.092, high: 0.112, pull: only(thigh) },
        { at: v(0.01, 0.37, z(0.125)), wide: 0.078, high: 0.09, pull: only(thigh) },
        { at: v(0.02, 0.28, z(0.125)), wide: 0.06, high: 0.064, pull: between(thigh, shin, 0.5) },
        { at: v(0.01, 0.19, z(0.125)), wide: 0.05, high: 0.053, pull: only(shin) },
        { at: v(0, 0.1, z(0.125)), wide: 0.052, high: 0.054, pull: between(shin, foot, 0.4) },
      ],
      (_, along) => (along > 0.62 ? paint.cobalt : along > 0.4 ? paint.cream : paint.flame),
      14,
    )
    for (let row = 0; row < 3; row++)
      for (const across of [-0.5, 0.5])
        made.scale(
          v(-0.01 + across * 0.1, 0.52 - row * 0.062, z(0.185 - row * 0.008)),
          unit(v(across, 0.1, side * 0.9)),
          unit(v(0, -1, -side * 0.12)),
          0.11,
          0.062,
          only(thigh),
          [paint.gold, paint.flame],
        )
    made.ball(
      v(0.055, 0.058, z(0.128)),
      v(0.145, 0.06, 0.078),
      only(foot),
      (_, _up, way) => (way.y < -0.5 ? paint.blush : paint.cream),
      18,
      12,
    )
    for (const claw of [-1, 0, 1])
      made.ball(
        v(0.19 - Math.abs(claw) * 0.012, 0.045, z(0.128) + claw * 0.042),
        v(0.036, 0.024, 0.019),
        only(foot),
        flat(paint.claw),
        8,
        6,
      )
  }
}

function tail(made: Shaper) {
  const spots = Array.from({ length: 11 }, (_, index) => {
    const share = index / 10
    const at = v(-0.06 - share * 0.98, 0.5 - share * 0.19 + share * share * 0.02, 0)
    const place = share * 5.2 - 0.35
    const low = Math.max(0, Math.min(4, Math.floor(place)))
    const pull =
      place < 0
        ? between(0, joint.tail, place + 1)
        : between(joint.tail + low, joint.tail + Math.min(low + 1, 4), place - low)
    return { at, wide: 0.15 * (1 - share) ** 0.75 + 0.012, high: 0.115 * (1 - share) ** 0.8 + 0.01, pull }
  })
  made.tube(spots, (_, _along, way) => mixed(paint.cream, paint.flame, way.y * 6 + 2.6), 14)
  // From the tip in, each ring of scales covers the one behind it.
  for (let row = 0; row < 12; row++) {
    const share = 0.94 - row * 0.077
    const place = share * 10
    const [from, to] = [spots[Math.floor(place)]!, spots[Math.min(Math.floor(place) + 1, 10)]!]
    const part = place % 1
    const at = v(from.at.x + (to.at.x - from.at.x) * part, from.at.y + (to.at.y - from.at.y) * part, 0)
    const [wide, high] = [from.wide + (to.wide - from.wide) * part, from.high + (to.high - from.high) * part]
    const count = share > 0.7 ? 3 : 5
    for (let index = 0; index < count; index++) {
      const turn = ((index + (row % 2) * 0.5) / (count - 0.5) - 0.5) * 3.2
      const out = unit(v(0, Math.cos(turn), Math.sin(turn)))
      made.scale(
        v(at.x + 0.05, at.y + Math.cos(turn) * high, Math.sin(turn) * wide),
        out,
        unit(v(-1, -0.2 - Math.cos(turn) * 0.1, -Math.sin(turn) * 0.12)),
        0.075 + wide * 0.65,
        0.026 + wide * 0.4,
        from.pull,
        [paint.gold, paint.flame],
      )
    }
  }
}

function scarf(made: Shaper) {
  made.grid(24, 8, (column, row) => {
    const [round, tilt] = [(column / 24) * Math.PI * 2, (-row / 8) * Math.PI * 2]
    const far = 0.105 + Math.cos(tilt) * 0.045
    return {
      at: v(
        0.02 + Math.sin(round) * far,
        0.965 + Math.sin(tilt) * 0.045 - Math.sin(round) * 0.012,
        Math.cos(round) * far * 1.05,
      ),
      pull: only(joint.chest),
      colour: row % 4 === 0 ? paint.deep : paint.cobalt,
    }
  })
  for (const which of [0, 1]) {
    const first = joint.scarf + which * 6
    const parts = 24
    made.grid(
      4,
      parts,
      (column, row) => {
        const share = row / parts
        const place = share * 6 - 0.5
        const low = Math.max(0, Math.min(5, Math.floor(place)))
        const wide = (0.05 + share * 0.055) * (which ? 1 : 0.85)
        const across = column / 2 - 1
        const stripe = share > 0.8 && share < 0.87
        return {
          at: v(
            -0.09 - share * (which ? 1.14 : 0.98),
            0.97 + across * wide,
            (which ? 0.07 : -0.03) + (1 - across * across) * 0.016,
          ),
          pull: place < 0 ? only(first) : between(first + low, first + Math.min(low + 1, 5), place - low),
          colour: stripe ? paint.milk : mixed(paint.cobalt, paint.deep, Math.abs(across) * 0.7),
        }
      },
      true,
    )
  }
}

export function saffiMesh() {
  const made = shaper()
  trunk(made)
  skull(made)
  limbs(made)
  tail(made)
  scarf(made)
  const mesh = made.build()
  for (let corner = 0; corner < mesh.positions.length / 3; corner++) {
    const y = mesh.positions[corner * 3 + 1]!
    let share = 0
    for (let one = 0; one < 4; one++)
      if (legs.has(mesh.joints[corner * 4 + one]!)) share += mesh.weights[corner * 4 + one]!
    mesh.positions[corner * 3 + 1] = raised(y, true) * share + raised(y, false) * (1 - share)
  }
  return mesh
}

export const ballJoints: readonly Joint[] = [{ name: 'ball', parent: -1, at: [0, 0, 0] }]
export const ballSize = 0.56
/** Curled up: scales all the way round, tips towards the way it turns, with her cream sides and a turn of scarf. */
export function ballMesh() {
  const made = shaper()
  const size = ballSize
  made.ball(
    v(0, 0, 0),
    v(size, size, size * 0.86),
    only(0),
    (_, _up, way) => (Math.abs(way.z) > 0.86 ? paint.cream : Math.abs(way.z) > 0.74 ? paint.cobalt : paint.ember),
    28,
    20,
  )
  const rings = 7
  for (let ring = 0; ring < rings; ring++) {
    const tilt = ((ring + 0.5) / rings - 0.5) * 1.75
    const reach = Math.cos(tilt) * size
    const count = 13
    for (let index = 0; index < count; index++) {
      const turn = ((index + (ring % 2) * 0.5) / count) * Math.PI * 2
      const out = unit(v(Math.cos(turn) * Math.cos(tilt), Math.sin(turn) * Math.cos(tilt), Math.sin(tilt)))
      // The ball turns clockwise as it rolls along +X, so tips trail the other way.
      const way = v(-Math.sin(turn), Math.cos(turn), 0)
      made.scale(
        v(Math.cos(turn) * reach, Math.sin(turn) * reach, Math.sin(tilt) * size * 0.86),
        out,
        way,
        0.33,
        0.115,
        only(0),
        [paint.gold, index % 3 ? paint.flame : paint.ember],
      )
    }
  }
  return made.build()
}
