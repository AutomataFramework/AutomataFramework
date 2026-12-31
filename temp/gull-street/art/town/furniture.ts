// Things that stand on the pavement. Each takes the spot it stands on, facing the road.
import type { Finish } from '../../src/paint.ts'
import { scatter } from './facade.ts'
import { box, facing, lathe, leaf, place, quad, solidBox, tube, type Triple } from './sheet.ts'

export const lampSpots: Triple[] = []
const kerb = 0.15

export function streetLamp(x: number, z: number, turn: number) {
  const frame = facing(x, z, turn, kerb)
  lathe(
    'ironTeal',
    frame,
    [0, 0, 0],
    [
      [0.2, 0],
      [0.2, 0.12],
      [0.13, 0.2],
      [0.11, 0.7],
      [0.075, 0.8],
      [0.055, 2.4],
      [0.045, 4.1],
    ],
    12,
  )
  tube(
    'ironTeal',
    frame,
    [
      [0, 4.05, 0],
      [0, 4.45, 0.08],
      [0, 4.7, 0.35],
      [0, 4.76, 0.75],
      [0, 4.66, 1.1],
    ],
    0.035,
    8,
  )
  tube(
    'ironTeal',
    frame,
    [
      [0, 3.75, 0.03],
      [0, 4, 0.3],
      [0, 4.4, 0.5],
      [0, 4.7, 0.55],
    ],
    0.016,
    6,
  )
  lathe(
    'ironTeal',
    frame,
    [0, 4.36, 1.15],
    [
      [0.03, 0.32],
      [0.09, 0.27],
      [0.29, 0.06],
      [0.3, 0.02],
    ],
    14,
  )
  lathe(
    'lampWarm',
    frame,
    [0, 4.24, 1.15],
    [
      [0.0, 0],
      [0.12, 0.02],
      [0.19, 0.09],
      [0.2, 0.15],
    ],
    12,
  )
  solidBox(frame, [0, 1.2, 0], [0.3, 2.4, 0.3], 'props')
  lampSpots.push(place(frame, [0, 4.2, 1.15]))
}

export function palm(x: number, z: number, tall: number, seed: number) {
  const roll = scatter(seed)
  const frame = facing(x, z, roll() * 360, kerb)
  const bend = 0.4 + roll() * 0.7
  const at = (share: number): Triple => [bend * share * share, tall * share, 0]
  const steps = 13
  tube(
    'bark',
    frame,
    Array.from({ length: steps }, (_, index) => at(index / (steps - 1))),
    (share) => (share < 0.06 ? 0.25 : 0.17 - share * 0.055),
    9,
  )
  // Rings where old fronds came away.
  for (let ring = 1; ring < 20; ring += 1) {
    const [across, up] = at(ring / 20)
    lathe(
      'bark',
      frame,
      [across, up, 0],
      [
        [0.172 - ring * 0.0026, -0.05],
        [0.195 - ring * 0.0026, 0.01],
        [0.165 - ring * 0.0026, 0.05],
      ],
      9,
    )
  }
  const top = at(1)
  const fronds = 21
  for (let index = 0; index < fronds; index += 1) {
    const turn = (index / fronds) * Math.PI * 2 * 2.618 + roll() * 0.3
    const lift = 1.15 - (index / fronds) * 1.75
    frond(frame, top, turn, lift, 2.2 + roll() * 0.7, index > fronds * 0.75 ? 'bark' : index % 3 ? 'leaf' : 'leafDark')
  }
  for (let nut = 0; nut < 5; nut += 1)
    lathe(
      'bark',
      frame,
      [top[0] + Math.sin(nut * 1.3) * 0.2, top[1] - 0.22, Math.cos(nut * 1.3) * 0.2],
      [
        [0, -0.12],
        [0.1, -0.05],
        [0.11, 0.03],
        [0, 0.12],
      ],
      7,
    )
  // A square of soil in the paving, edged with stone.
  box('curb', frame, [0, 0.03, 0], [1.3, 0.1, 1.3], { bevel: 0.03 })
  box('bark', frame, [0, 0.05, 0], [1.05, 0.09, 1.05], { bevel: 0 })
  solidBox(frame, [0, 1.2, 0], [0.45, 2.4, 0.45], 'props')
}
function frond(
  frame: ReturnType<typeof facing>,
  top: Triple,
  turn: number,
  lift: number,
  long: number,
  finish: Finish,
) {
  const parts = 11
  const spine = Array.from({ length: parts + 1 }, (_, index) => {
    const share = index / parts
    const angle = lift - share * share * 1.9
    return { share, angle }
  })
  let reach = 0,
    up = 0
  const points = spine.map(({ angle }, index) => {
    if (index) {
      reach += (Math.cos(angle) * long) / parts
      up += (Math.sin(angle) * long) / parts
    }
    return [reach, up] as const
  })
  const sine = Math.sin(turn),
    cosine = Math.cos(turn)
  const world = (index: number, side: number, drop: number): Triple => {
    const [far, high] = points[index]!
    return place(frame, [
      top[0] + sine * far + cosine * side,
      top[1] + high + drop,
      top[2] + cosine * far - sine * side,
    ])
  }
  for (let index = 0; index < parts; index += 1) {
    const share = (index + 0.5) / parts
    const wide = 0.62 * Math.sin(Math.min(1, share * 1.25 + 0.12) * Math.PI * 0.86) + 0.05
    for (const side of [-1, 1])
      // Leaflets sweep towards the tip and hang.
      for (const half of [0, 0.5]) {
        const lean = (one: number): Triple => {
          const a = world(index, 0, 0),
            b = world(index + 1, 0, 0)
          return [a[0] + (b[0] - a[0]) * one, a[1] + (b[1] - a[1]) * one, a[2] + (b[2] - a[2]) * one]
        }
        const tip = world(Math.min(parts, index + 2), side * wide, -wide * 0.55)
        const root = lean(half),
          next = lean(half + 0.42)
        const face: [Triple, Triple, Triple, Triple] = side > 0 ? [root, next, tip, tip] : [next, root, tip, tip]
        leaf(finish, face)
      }
  }
}

export function planter(x: number, z: number, turn: number, wide = 1.4, bloom: Finish = 'bloom') {
  const frame = facing(x, z, turn, kerb)
  box('terracotta', frame, [0, 0.22, 0], [wide, 0.44, 0.5], { bevel: 0.03, blocks: true })
  box('terracotta', frame, [0, 0.43, 0], [wide + 0.08, 0.07, 0.58], { bevel: 0.02 })
  bush(frame, [0, 0.55, 0], [wide * 0.48, 0.36, 0.27], 260, bloom, x * 7 + z)
  solidBox(frame, [0, 0.35, 0], [wide, 0.7, 0.5], 'props')
}
function bush(
  frame: ReturnType<typeof facing>,
  centre: Triple,
  size: Triple,
  leaves: number,
  bloom: Finish | null,
  seed: number,
) {
  const roll = scatter(Math.abs(Math.round(seed * 13)) + 3)
  for (let index = 0; index < leaves; index += 1) {
    const turn = roll() * Math.PI * 2,
      rise = roll() * 1.5 - 0.35
    const push = 0.72 + roll() * 0.34
    const at: Triple = [
      centre[0] + Math.sin(turn) * Math.cos(rise) * size[0] * push,
      centre[1] + Math.sin(rise) * size[1] * push,
      centre[2] + Math.cos(turn) * Math.cos(rise) * size[2] * push,
    ]
    const flower = bloom && roll() < 0.16
    const wide = flower ? 0.05 : 0.055 + roll() * 0.03,
      long = flower ? 0.05 : 0.11 + roll() * 0.07
    const spin = roll() * Math.PI * 2
    const across: Triple = [Math.cos(spin) * wide, 0.02, -Math.sin(spin) * wide]
    const out: Triple = [Math.sin(turn) * long, Math.sin(rise) * long * 0.7 + 0.03, Math.cos(turn) * long]
    const outward = place({ ...frame, origin: [0, 0, 0] }, [
      Math.sin(turn) * Math.cos(rise),
      Math.sin(rise) + 0.35,
      Math.cos(turn) * Math.cos(rise),
    ])
    const point = (a: number, b: number) =>
      place(frame, [
        at[0] + across[0] * a + out[0] * b,
        at[1] + across[1] * a + out[1] * b,
        at[2] + across[2] * a + out[2] * b,
      ])
    // One side is enough: the round normal lights the clump as a whole.
    const face = [point(0, 0), point(1, 0.5), point(0, 1), point(-1, 0.5)] as const
    quad(flower ? bloom : index % 3 ? 'leaf' : 'leafDark', face, { normals: [outward, outward, outward, outward] })
    quad(flower ? bloom : 'leafDark', [face[0], face[3], face[2], face[1]], {
      normals: [outward, outward, outward, outward],
    })
  }
}

export function bench(x: number, z: number, turn: number) {
  const frame = facing(x, z, turn, kerb)
  for (let slat = 0; slat < 4; slat += 1)
    box('deck', frame, [0, 0.44, -0.16 + slat * 0.125], [1.7, 0.035, 0.1], { bevel: 0.01 })
  for (let slat = 0; slat < 3; slat += 1)
    box('deck', frame, [0, 0.62 + slat * 0.13, -0.27 - slat * 0.035], [1.7, 0.1, 0.03], { bevel: 0.01, lean: -0.25 })
  for (const side of [-0.7, 0.7]) {
    tube(
      'ironTeal',
      frame,
      [
        [side, 0, 0.24],
        [side, 0.4, 0.22],
        [side, 0.42, -0.18],
        [side, 0.95, -0.37],
      ],
      0.024,
      6,
    )
    tube(
      'ironTeal',
      frame,
      [
        [side, 0, -0.32],
        [side, 0.42, -0.18],
      ],
      0.024,
      6,
    )
    tube(
      'ironTeal',
      frame,
      [
        [side, 0.42, 0.2],
        [side, 0.62, 0.2],
        [side, 0.65, -0.25],
      ],
      0.018,
      6,
    )
  }
  solidBox(frame, [0, 0.4, 0], [1.8, 0.8, 0.6], 'props')
}
export function hydrant(x: number, z: number) {
  const frame = facing(x, z, 0, kerb)
  lathe(
    'hydrant',
    frame,
    [0, 0, 0],
    [
      [0.17, 0],
      [0.17, 0.05],
      [0.115, 0.07],
      [0.11, 0.48],
      [0.15, 0.5],
      [0.15, 0.55],
      [0.12, 0.62],
      [0.06, 0.7],
      [0.035, 0.72],
      [0.035, 0.78],
      [0, 0.78],
    ],
    14,
  )
  tube(
    'hydrant',
    frame,
    [
      [-0.2, 0.38, 0],
      [0.2, 0.38, 0],
    ],
    0.055,
    8,
  )
  for (const side of [-0.21, 0.21])
    tube(
      'steel',
      frame,
      [
        [side, 0.38, 0],
        [side * 1.1, 0.38, 0],
      ],
      0.066,
      6,
    )
  solidBox(frame, [0, 0.4, 0], [0.34, 0.8, 0.34], 'props')
}
export function mailbox(x: number, z: number, turn: number) {
  const frame = facing(x, z, turn, kerb)
  for (const [u, n] of [
    [-0.2, -0.17],
    [0.2, -0.17],
    [-0.2, 0.17],
    [0.2, 0.17],
  ] as const)
    box('iron', frame, [u, 0.12, n], [0.06, 0.24, 0.06])
  box('mailbox', frame, [0, 0.66, 0], [0.54, 0.86, 0.48], { bevel: 0.03 })
  const arc = 8
  for (let step = 0; step < arc; step += 1) {
    const point = (index: number, side: number): Triple => {
      const angle = (index / arc) * Math.PI
      return place(frame, [side * 0.27, 1.08 + Math.sin(angle) * 0.24, Math.cos(angle) * 0.24])
    }
    quad('mailbox', [point(step, -1), point(step, 1), point(step + 1, 1), point(step + 1, -1)])
    for (const side of [-1, 1]) {
      const centre = place(frame, [side * 0.27, 1.08, 0])
      const face =
        side > 0
          ? [centre, point(step, 1), point(step + 1, 1), point(step + 1, 1)]
          : [centre, point(step + 1, -1), point(step, -1), point(step, -1)]
      quad('mailbox', (side > 0 ? [face[0], face[2], face[1], face[1]] : [face[0], face[2], face[1], face[1]]) as never)
    }
  }
  box('trim', frame, [0, 0.98, 0.245], [0.34, 0.05, 0.01], { bevel: 0 })
  solidBox(frame, [0, 0.65, 0], [0.56, 1.3, 0.5], 'props')
}
export function meter(x: number, z: number, turn: number) {
  const frame = facing(x, z, turn, kerb)
  lathe(
    'steel',
    frame,
    [0, 0, 0],
    [
      [0.05, 0],
      [0.03, 0.05],
      [0.028, 1.05],
    ],
    8,
  )
  lathe(
    'iron',
    frame,
    [0, 1.03, 0],
    [
      [0.03, 0],
      [0.085, 0.06],
      [0.095, 0.2],
      [0.07, 0.3],
      [0, 0.34],
    ],
    10,
  )
}
export function hedge(x: number, z: number, turn: number, wide: number) {
  const frame = facing(x, z, turn, kerb)
  box('curb', frame, [0, 0.14, 0], [wide, 0.28, 0.7], { bevel: 0.03, blocks: true })
  box('leafDark', frame, [0, 0.5, 0], [wide - 0.2, 0.55, 0.42], { bevel: 0.1 })
  for (let at = -wide / 2 + 0.4; at < wide / 2; at += 0.6)
    bush(frame, [at, 0.52, 0], [0.42, 0.42, 0.34], 90, 'bloom', x + z * 3 + at)
  solidBox(frame, [0, 0.45, 0], [wide, 0.9, 0.7], 'props')
}
export function parasolTable(x: number, z: number, cloth: [Finish, Finish], seed: number) {
  const roll = scatter(seed)
  const frame = facing(x, z, roll() * 90, kerb)
  lathe(
    'steel',
    frame,
    [0, 0, 0],
    [
      [0.24, 0],
      [0.24, 0.03],
      [0.03, 0.06],
      [0.028, 0.7],
    ],
    10,
  )
  lathe(
    'trim',
    frame,
    [0, 0.7, 0],
    [
      [0, 0],
      [0.42, 0],
      [0.42, 0.035],
      [0, 0.035],
    ],
    18,
  )
  tube(
    'steel',
    frame,
    [
      [0, 0.7, 0],
      [0, 2.82, 0],
    ],
    0.022,
    6,
  )
  const ribs = 16,
    wide = 1.25
  for (let rib = 0; rib < ribs; rib += 1) {
    const point = (index: number, far: number, up: number): Triple => {
      const angle = (index / ribs) * Math.PI * 2
      return place(frame, [Math.sin(angle) * far, up, Math.cos(angle) * far])
    }
    const finish = cloth[rib % 2]!
    leaf(finish, [
      point(rib, wide, 2.42),
      point(rib + 1, wide, 2.42),
      point(rib + 1, wide * 0.5, 2.7),
      point(rib, wide * 0.5, 2.7),
    ])
    leaf(finish, [
      point(rib, wide * 0.5, 2.7),
      point(rib + 1, wide * 0.5, 2.7),
      point(rib + 1, 0.02, 2.86),
      point(rib, 0.02, 2.86),
    ])
    leaf(finish, [point(rib, wide, 2.3), point(rib + 1, wide, 2.3), point(rib + 1, wide, 2.42), point(rib, wide, 2.42)])
  }
  for (const turn of [0, 120, 240]) chair(frame, turn + roll() * 20)
  for (const at of [-0.15, 0.16])
    lathe(
      'trim',
      frame,
      [at, 0.735, at * 0.8],
      [
        [0.02, 0],
        [0.035, 0.09],
        [0.033, 0.09],
      ],
      8,
    )
  solidBox(frame, [0, 0.4, 0], [0.8, 0.8, 0.8], 'props')
}
function chair(table: ReturnType<typeof facing>, degrees: number) {
  const angle = (degrees * Math.PI) / 180
  const [x, , z] = place(table, [Math.sin(angle) * 0.78, 0, Math.cos(angle) * 0.78])
  const spin = Math.atan2(table.origin[0] - x, table.origin[2] - z)
  const frame = facing(x, z, (spin * 180) / Math.PI, kerb)
  lathe(
    'enamelTeal',
    frame,
    [0, 0.44, 0],
    [
      [0, 0.02],
      [0.2, 0.02],
      [0.21, 0],
      [0, -0.01],
    ],
    12,
  )
  for (const [u, n] of [
    [-0.14, -0.14],
    [0.14, -0.14],
    [-0.14, 0.14],
    [0.14, 0.14],
  ] as const)
    tube(
      'enamelTeal',
      frame,
      [
        [u, 0.44, n],
        [u * 1.35, 0, n * 1.35],
      ],
      0.012,
      5,
    )
  tube(
    'enamelTeal',
    frame,
    [
      [-0.17, 0.44, -0.12],
      [-0.18, 0.75, -0.2],
      [-0.1, 0.88, -0.23],
      [0.1, 0.88, -0.23],
      [0.18, 0.75, -0.2],
      [0.17, 0.44, -0.12],
    ],
    0.013,
    6,
  )
  tube(
    'enamelTeal',
    frame,
    [
      [-0.18, 0.68, -0.18],
      [0.18, 0.68, -0.18],
    ],
    0.011,
    5,
  )
}
export function barrier(x: number, z: number, turn: number) {
  const frame = facing(x, z, turn)
  for (let part = 0; part < 9; part += 1)
    box(part % 2 ? 'hydrant' : 'enamelWhite', frame, [-1.2 + part * 0.3, 0.92, 0], [0.3, 0.24, 0.05], { bevel: 0 })
  for (const side of [-1, 1])
    for (const lean of [-0.28, 0.28])
      box('steel', frame, [side, 0.5, lean / 2], [0.05, 1.05, 0.05], { lean: -lean / 1.05, bevel: 0 })
  for (const side of [-1, 1])
    lathe(
      'neonAmber',
      frame,
      [side, 1.05, 0],
      [
        [0, 0],
        [0.07, 0.01],
        [0.07, 0.13],
        [0, 0.15],
      ],
      9,
    )
}
export function bollard(x: number, z: number) {
  const frame = facing(x, z, 0, kerb)
  lathe(
    'ironTeal',
    frame,
    [0, 0, 0],
    [
      [0.12, 0],
      [0.12, 0.08],
      [0.085, 0.12],
      [0.08, 0.75],
      [0.105, 0.78],
      [0.09, 0.88],
      [0, 0.93],
    ],
    12,
  )
  solidBox(frame, [0, 0.45, 0], [0.24, 0.9, 0.24], 'props')
}
/** Warm bulbs on a sagging wire. */
export function bulbs(from: Triple, to: Triple, sag: number, count: number) {
  const at = (share: number): Triple => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share - Math.sin(share * Math.PI) * sag,
    from[2] + (to[2] - from[2]) * share,
  ]
  const world = facing(0, 0, 0)
  tube(
    'rubber',
    world,
    Array.from({ length: 13 }, (_, index) => at(index / 12)),
    0.009,
    4,
  )
  for (let bulb = 0; bulb < count; bulb += 1) {
    const [x, y, z] = at((bulb + 0.5) / count)
    lathe(
      'lampWarm',
      world,
      [x, y - 0.12, z],
      [
        [0, 0],
        [0.04, 0.02],
        [0.05, 0.06],
        [0.02, 0.11],
      ],
      7,
    )
  }
}
export function beachUmbrella(x: number, z: number, y: number, cloth: [Finish, Finish], turn: number) {
  const frame = facing(x, z, turn, y)
  tube(
    'trim',
    frame,
    [
      [0, -0.1, 0],
      [0.3, 2.1, 0],
    ],
    0.025,
    6,
  )
  for (let rib = 0; rib < 12; rib += 1) {
    const point = (index: number, far: number, up: number): Triple => {
      const angle = (index / 12) * Math.PI * 2
      return place(frame, [
        0.28 + Math.sin(angle) * far + up * 0.14 - 0.28,
        up - Math.sin(angle) * far * 0.14,
        Math.cos(angle) * far,
      ])
    }
    leaf(cloth[rib % 2]!, [
      point(rib, 1.3, 1.68),
      point(rib + 1, 1.3, 1.68),
      point(rib + 1, 0.7, 2.02),
      point(rib, 0.7, 2.02),
    ])
    leaf(cloth[rib % 2]!, [
      point(rib, 0.7, 2.02),
      point(rib + 1, 0.7, 2.02),
      point(rib + 1, 0, 2.14),
      point(rib, 0, 2.14),
    ])
  }
  box(cloth[0], frame, [0.3, 0.02, 1.1], [0.9, 0.03, 1.9], { bevel: 0.01 })
  box(cloth[1], frame, [0.3, 0.025, 1.1], [0.3, 0.03, 1.9], { bevel: 0.01 })
}
