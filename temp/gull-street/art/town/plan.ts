// The layout of Gull Street: one block, a road round it, and the sea to the south.
import type { Finish } from '../../src/paint.ts'
import { facade, heightOf, roof, scatter, type Style } from './facade.ts'
import * as furniture from './furniture.ts'
import { letters, neonBoard } from './letters.ts'
import { blocker, box, facing, ground, lathe, place, quad, solidBox, tube, type Triple } from './sheet.ts'

type Side = 'south' | 'north' | 'east' | 'west'
type House = {
  x: readonly [number, number]
  z: readonly [number, number]
  style: Style
  fronts: Partial<Record<Side, 'main' | 'plain'>>
}
const plain = { kind: 'plain', frame: 'trim', door: 'door' } as const
const turns: Record<Side, number> = { south: 0, east: 90, north: 180, west: 270 }

/** The wall of a house on one side, from its left corner as seen from outside. */
function wallOf({ x, z }: Pick<House, 'x' | 'z'>, side: Side) {
  const [left, right] = x,
    [back, front] = z
  const corner = { south: [left, front], east: [right, front], north: [right, back], west: [left, back] }[side] as [
    number,
    number,
  ]
  const width = side === 'south' || side === 'north' ? right - left : front - back
  return { wall: facing(corner[0], corner[1], turns[side]), width }
}
function house(plan: House) {
  const { x, z, style, fronts } = plan
  const height = heightOf(style)
  for (const side of ['south', 'north', 'east', 'west'] as const) {
    const { wall, width } = wallOf(plan, side)
    const front = fronts[side]
    if (front)
      facade(
        wall,
        width,
        front === 'main'
          ? style
          : {
              ...style,
              shop: plain,
              top: style.top === 'cornice' ? 'cornice' : 'flat',
              balconies: false,
              seed: style.seed + 7,
            },
      )
    else
      quad(
        style.wall,
        [
          place(wall, [0, 0, 0]),
          place(wall, [width, 0, 0]),
          place(wall, [width, height, 0]),
          place(wall, [0, height, 0]),
        ],
        { cell: 3 },
      )
    // One plain slab for shade, whatever the wall looks like.
    const low = front === 'main' ? 3.4 : 0
    blocker(
      place(wall, [0, low, -0.4]),
      place(wall, [width, low, -0.4]),
      place(wall, [width, height, -0.4]),
      place(wall, [0, height, -0.4]),
    )
  }
  const wide = x[1] - x[0],
    deep = z[1] - z[0]
  roof((x[0] + x[1]) / 2, (z[0] + z[1]) / 2, wide, deep, height, style.seed)
  if (style.shop.kind !== 'garage')
    solidBox(ground, [(x[0] + x[1]) / 2, height / 2, (z[0] + z[1]) / 2], [wide, height, deep])
}

const houses: House[] = [
  // The block. South side first, in full sun.
  {
    x: [-17, -8.5],
    z: [0, 10],
    fronts: { south: 'main', west: 'plain' },
    style: {
      wall: 'mint',
      trim: 'trim',
      storeys: 2,
      bay: 2.7,
      bands: 'trimTeal',
      top: 'steps',
      seed: 11,
      shop: { kind: 'cafe', frame: 'trimTeal', door: 'doorRed', awning: ['awningRed', 'awningCream'], inside: 'room' },
    },
  },
  {
    x: [-8.5, -2],
    z: [0, 10],
    fronts: { south: 'main', east: 'plain' },
    style: {
      wall: 'cream',
      trim: 'trim',
      storeys: 3,
      bay: 2.6,
      shutters: 'shutterBlue',
      top: 'cornice',
      seed: 23,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door', awning: 'awningTeal' },
    },
  },
  {
    x: [2, 12],
    z: [0, 10],
    fronts: { south: 'main', west: 'plain' },
    style: {
      wall: 'pink',
      trim: 'trim',
      storeys: 4,
      bay: 2.5,
      balconies: true,
      bands: 'trim',
      top: 'fins',
      seed: 31,
      shop: { kind: 'hotel', frame: 'trim', door: 'door', inside: 'lemon' },
    },
  },
  {
    x: [12, 17],
    z: [0, 10],
    fronts: { south: 'main', east: 'plain' },
    style: {
      wall: 'sky',
      trim: 'trim',
      storeys: 2,
      bay: 2.4,
      top: 'cornice',
      seed: 47,
      shop: { kind: 'shop', frame: 'trimRed', door: 'doorRed', awning: ['awningYellow', 'awningCream'] },
    },
  },
  {
    x: [-17, -2],
    z: [-10, 0],
    fronts: { north: 'main', west: 'plain', east: 'plain' },
    style: {
      wall: 'brick',
      trim: 'trim',
      storeys: 3,
      bay: 2.8,
      top: 'cornice',
      seed: 53,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'door', awning: 'awningYellow' },
    },
  },
  {
    x: [2, 17],
    z: [-10, 0],
    fronts: { north: 'main', west: 'plain', east: 'plain' },
    style: {
      wall: 'lemon',
      trim: 'trim',
      storeys: 3,
      bay: 2.7,
      shutters: 'shutterGreen',
      top: 'cornice',
      seed: 61,
      shop: { kind: 'shop', frame: 'trimRed', door: 'doorRed' },
    },
  },
  // West side, facing the block.
  {
    x: [-41, -31],
    z: [-2, 10],
    fronts: { east: 'main', south: 'plain' },
    style: {
      wall: 'coral',
      trim: 'trim',
      storeys: 3,
      bay: 2.7,
      shutters: 'shutterGrey',
      balconies: true,
      top: 'cornice',
      seed: 71,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door', awning: ['awningTeal', 'awningCream'] },
    },
  },
  {
    x: [-41, -31],
    z: [-13, -2],
    fronts: { east: 'main' },
    style: {
      wall: 'white',
      trim: 'trimTeal',
      storeys: 2,
      bay: 2.6,
      bands: 'trimTeal',
      top: 'steps',
      seed: 83,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'doorRed', awning: 'awningRed' },
    },
  },
  {
    x: [-41, -31],
    z: [-34, -13],
    fronts: { east: 'main' },
    style: {
      wall: 'buff',
      trim: 'trim',
      storeys: 4,
      bay: 2.9,
      top: 'cornice',
      seed: 89,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door' },
    },
  },
  // North side, in shade, where the neon shows.
  {
    x: [-31, -19],
    z: [-36, -24],
    fronts: { south: 'main' },
    style: {
      wall: 'lilac',
      trim: 'trim',
      storeys: 3,
      bay: 2.6,
      balconies: true,
      top: 'flat',
      bands: 'trim',
      seed: 97,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door', awning: 'awningCream' },
    },
  },
  {
    x: [-19, -4],
    z: [-36, -24],
    fronts: { south: 'main', east: 'plain' },
    style: {
      wall: 'cream',
      trim: 'trimRed',
      storeys: 3,
      bay: 3.2,
      bands: 'trimRed',
      top: 'steps',
      seed: 101,
      shop: { kind: 'cinema', frame: 'trimRed', door: 'doorRed', inside: 'awningRed' },
    },
  },
  {
    x: [-4, 9],
    z: [-36, -24],
    fronts: { south: 'main', west: 'plain' },
    style: {
      wall: 'brick',
      trim: 'trim',
      storeys: 4,
      bay: 2.7,
      top: 'cornice',
      seed: 107,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'door', awning: ['awningRed', 'awningCream'] },
    },
  },
  {
    x: [9, 21],
    z: [-36, -24],
    fronts: { south: 'main', west: 'plain' },
    style: {
      wall: 'mint',
      trim: 'trim',
      storeys: 2,
      bay: 2.5,
      shutters: 'shutterGreen',
      top: 'cornice',
      seed: 113,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'doorRed' },
    },
  },
  {
    x: [21, 31],
    z: [-36, -24],
    fronts: { south: 'main', west: 'plain' },
    style: {
      wall: 'pink',
      trim: 'trim',
      storeys: 3,
      bay: 2.6,
      top: 'steps',
      seed: 127,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'door', awning: 'awningTeal' },
    },
  },
  // East side, with Nettie's garage.
  {
    x: [31, 41],
    z: [-34, -14],
    fronts: { west: 'main' },
    style: {
      wall: 'sage',
      trim: 'trim',
      storeys: 3,
      bay: 2.8,
      top: 'cornice',
      seed: 131,
      shop: { kind: 'shop', frame: 'trimRed', door: 'door', awning: ['awningYellow', 'awningCream'] },
    },
  },
  {
    x: [31, 41],
    z: [-14, -3],
    fronts: { west: 'main', north: 'plain' },
    style: {
      wall: 'white',
      trim: 'trimRed',
      storeys: 2,
      bay: 2.7,
      bands: 'trimRed',
      top: 'flat',
      seed: 137,
      shop: { kind: 'garage', frame: 'trimRed', door: 'doorRed' },
    },
  },
  {
    x: [31, 41],
    z: [-3, 10],
    fronts: { west: 'main', south: 'plain', north: 'plain' },
    style: {
      wall: 'lemon',
      trim: 'trim',
      storeys: 4,
      bay: 2.6,
      balconies: true,
      shutters: 'shutterBlue',
      top: 'cornice',
      seed: 139,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door', awning: 'awningTeal' },
    },
  },
  // Past the road blocks, to close the view along the sea front.
  {
    x: [-55, -41],
    z: [-2, 10],
    fronts: { south: 'main' },
    style: {
      wall: 'sky',
      trim: 'trim',
      storeys: 4,
      bay: 2.7,
      balconies: true,
      top: 'fins',
      seed: 149,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'door', awning: 'awningYellow' },
    },
  },
  {
    x: [-70, -55],
    z: [-2, 10],
    fronts: { south: 'main' },
    style: {
      wall: 'cream',
      trim: 'trim',
      storeys: 3,
      bay: 2.9,
      top: 'cornice',
      seed: 151,
      shop: { kind: 'shop', frame: 'trimRed', door: 'door', awning: 'awningRed' },
    },
  },
  {
    x: [41, 54],
    z: [-3, 10],
    fronts: { south: 'main' },
    style: {
      wall: 'coral',
      trim: 'trim',
      storeys: 3,
      bay: 2.7,
      bands: 'trim',
      top: 'steps',
      seed: 157,
      shop: { kind: 'shop', frame: 'trimNavy', door: 'door', awning: 'awningCream' },
    },
  },
  {
    x: [54, 70],
    z: [-3, 10],
    fronts: { south: 'main' },
    style: {
      wall: 'mint',
      trim: 'trim',
      storeys: 5,
      bay: 2.8,
      balconies: true,
      top: 'fins',
      seed: 163,
      shop: { kind: 'shop', frame: 'trimTeal', door: 'door' },
    },
  },
]

const kerb = 0.15
function slab(x: readonly [number, number], z: readonly [number, number], finish: Finish = 'pavement') {
  const middle: Triple = [(x[0] + x[1]) / 2, 0, (z[0] + z[1]) / 2]
  const wide = x[1] - x[0],
    deep = z[1] - z[0]
  quad(
    finish,
    [
      [x[0], kerb, z[1]],
      [x[1], kerb, z[1]],
      [x[1], kerb, z[0]],
      [x[0], kerb, z[0]],
    ],
    { cell: 1.2 },
  )
  solidBox(ground, [middle[0], kerb / 2 - 0.2, middle[2]], [wide, kerb + 0.4, deep])
}
/** Kerb stones along the outside of a rectangle of paving. */
function kerbLine(from: readonly [number, number], to: readonly [number, number]) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1])
  const turn = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI
  const frame = facing(from[0], from[1], turn)
  const count = Math.round(long / 1.5)
  for (let stone = 0; stone < count; stone += 1)
    box('curb', frame, [((stone + 0.5) * long) / count, 0.075, -0.09], [long / count - 0.012, 0.17, 0.2], {
      bevel: 0.025,
      bottom: false,
      blocks: false,
    })
}
const paintAt = 0.012
function stripe(x0: number, x1: number, z0: number, z1: number, finish: Finish = 'line') {
  quad(
    finish,
    [
      [x0, paintAt, z1],
      [x1, paintAt, z1],
      [x1, paintAt, z0],
      [x0, paintAt, z0],
    ],
    { cell: 1.5 },
  )
}

function streets() {
  quad(
    'road',
    [
      [-75, 0, 21],
      [75, 0, 21],
      [75, 0, -40],
      [-75, 0, -40],
    ],
    { cell: 1.5, blocks: true },
  )
  solidBox(ground, [0, -0.5, 0], [160, 1, 120])
  slab([-20, 20], [-13, 13])
  slab([-31, -28], [-24, 13])
  slab([28, 31], [-24, 13])
  slab([-31, 31], [-24, -21])
  slab([-75, -28], [10, 13])
  slab([28, 75], [10, 13])
  for (const [from, to] of [
    [
      [-20, 13],
      [20, 13],
    ],
    [
      [20, 13],
      [20, -13],
    ],
    [
      [20, -13],
      [-20, -13],
    ],
    [
      [-20, -13],
      [-20, 13],
    ],
    [
      [-28, -21],
      [-28, 13],
    ].toReversed(),
    [
      [28, 13],
      [28, -21],
    ].toReversed(),
    [
      [-28, -21],
      [28, -21],
    ],
    [
      [-75, 13],
      [-28, 13],
    ],
    [
      [28, 13],
      [75, 13],
    ],
    [
      [75, 21],
      [-75, 21],
    ],
  ] as unknown as [[number, number], [number, number]][])
    kerbLine(from, to)
  // Lane marks round the block.
  for (let at = -70; at < 70; at += 4)
    if (Math.abs(Math.abs(at + 1) - 24) > 5) stripe(at, at + 2, 16.93, 17.07, 'lineYellow')
  for (let at = -16; at < 18; at += 4) stripe(at, at + 2, -17.07, -16.93, 'lineYellow')
  for (const x of [-24, 24]) for (let at = -10; at < 10; at += 4) stripe(x - 0.07, x + 0.07, at, at + 2, 'lineYellow')
  // Crossings at each corner of the block.
  for (const x of [-24, 24])
    for (const z of [-14.6, 11.4])
      for (let bar = 0; bar < 7; bar += 1) stripe(x - 3.45 + bar * 1.05, x - 2.9 + bar * 1.05, z, z + 2.2)
  for (const x of [-21.8, 19.6, -2.2])
    for (let bar = 0; bar < 7; bar += 1) stripe(x, x + 2.2, 13.55 + bar * 1.05, 14.1 + bar * 1.05)
  // Drains and patches.
  for (const [x, z] of [
    [-10, 13.35],
    [9, 13.35],
    [-20.35, 2],
    [20.35, -5],
    [5, -13.35],
  ] as const)
    box('iron', ground, [x, 0.005, z], [0.7, 0.03, 0.36], { bevel: 0.004, blocks: false })
  for (const [x, z] of [
    [-6, 15],
    [14, 19],
    [-24.8, -4],
    [23, 6],
    [-3, -18],
  ] as const)
    lathe(
      'iron',
      ground,
      [x, 0, z],
      [
        [0.36, 0],
        [0.36, 0.012],
        [0, 0.014],
      ],
      20,
    )
}

const beach = -1.7
const roll = (x: number, z: number) =>
  beach - (z - 29) * 0.085 + Math.sin(x * 0.31 + z * 0.9) * 0.05 + Math.sin(x * 0.12 - z * 0.4) * 0.07
function seaFront() {
  // Diamond paving, then a wall, then sand running into the water.
  const tile = 1
  const wide = 75
  quad(
    'promenade',
    [
      [-wide, kerb, 28.6],
      [wide, kerb, 28.6],
      [wide, kerb, 21],
      [-wide, kerb, 21],
    ],
    { cell: 1.2 },
  )
  for (let x = -wide; x < wide; x += tile * 4)
    for (const z of [22.7, 26.9]) {
      const y = kerb + 0.006
      quad(
        'promenadeDark',
        [
          [x, y, z],
          [x + 1.1, y, z + 1.1],
          [x + 2.2, y, z],
          [x + 1.1, y, z - 1.1],
        ],
        { cell: 1.2 },
      )
    }
  for (const z of [21.35, 28.1])
    quad(
      'promenadeDark',
      [
        [-wide, kerb + 0.005, z + 0.14],
        [wide, kerb + 0.005, z + 0.14],
        [wide, kerb + 0.005, z - 0.14],
        [-wide, kerb + 0.005, z - 0.14],
      ],
      { cell: 3 },
    )
  solidBox(ground, [0, kerb / 2 - 1, 24.9], [150, kerb + 2, 7.8])
  box('seawall', ground, [0, -0.8, 28.8], [150, 2.1, 0.5], { cell: 1.5, blocks: true, bevel: 0.04 })
  box('trim', ground, [0, 0.3, 28.8], [150, 0.12, 0.64], { cell: 1.5, bevel: 0.03 })
  for (let x = -74; x < 74; x += 3) {
    box('trim', ground, [x, 0.72, 28.8], [0.2, 0.78, 0.2], { bevel: 0.03 })
    lathe(
      'trim',
      ground,
      [x, 1.1, 28.8],
      [
        [0.13, 0],
        [0.13, 0.04],
        [0.07, 0.07],
        [0.11, 0.15],
        [0.07, 0.25],
        [0, 0.27],
      ],
      10,
    )
    for (const y of [0.55, 0.78, 1.0])
      tube(
        'ironTeal',
        ground,
        [
          [x + 0.1, y, 28.8],
          [x + 2.9, y, 28.8],
        ],
        0.022,
        6,
      )
  }
  solidBox(ground, [0, 0.8, 28.8], [150, 1.4, 0.4], 'props')
  // Sand with a slow swell in it.
  for (let x = -90; x < 90; x += 2)
    for (let z = 29; z < 57; z += 2)
      quad(
        'sand',
        [
          [x, roll(x, z + 2), z + 2],
          [x + 2, roll(x + 2, z + 2), z + 2],
          [x + 2, roll(x + 2, z), z],
          [x, roll(x, z), z],
        ],
        { blocks: z < 33 },
      )
  quad(
    'sand',
    [
      [-420, -4.4, 700],
      [420, -4.4, 700],
      [420, -4.4, 55],
      [-420, -4.4, 55],
    ],
    { cell: 60 },
  )
  for (const [index, x] of [-26, -14, -5, 9, 20, 31].entries())
    furniture.beachUmbrella(
      x,
      33.5 + (index % 3) * 1.2,
      roll(x, 34),
      [
        ['awningRed', 'awningCream'],
        ['awningTeal', 'awningCream'],
        ['awningYellow', 'awningCream'],
      ][index % 3] as [Finish, Finish],
      index * 70,
    )
  pier()
}
function pier() {
  const x = 14.5
  const deck = -0.1
  for (let z = 29.2; z < 62; z += 0.26)
    box('deck', ground, [x, deck, z], [3.4, 0.07, 0.24], { bevel: 0.012, blocks: false })
  quad(
    'dark',
    [
      [x - 1.7, deck - 0.05, 62],
      [x + 1.7, deck - 0.05, 62],
      [x + 1.7, deck - 0.05, 29],
      [x - 1.7, deck - 0.05, 29],
    ],
    { blocks: true },
  )
  for (let z = 30; z < 63; z += 4)
    for (const side of [-1.6, 1.6]) {
      tube(
        'wood',
        ground,
        [
          [x + side, -5, z],
          [x + side, deck + 1, z],
        ],
        0.13,
        8,
      )
      if (z < 60)
        for (const y of [0.45, 0.9])
          tube(
            'deck',
            ground,
            [
              [x + side, deck + y, z],
              [x + side, deck + y, z + 4],
            ],
            0.035,
            6,
          )
    }
  // A bait hut at the end.
  const hut = facing(x, 60, 180, deck)
  box('enamelTeal', hut, [0, 1.3, 0], [2.6, 2.5, 2.2], { bevel: 0.02 })
  box('trim', hut, [0, 1.35, 1.12], [1.6, 1, 0.05])
  box('windowWarm', hut, [0, 1.35, 1.14], [1.4, 0.8, 0.05], { bevel: 0 })
  for (const side of [-1, 1])
    box('awningRed', hut, [0, 2.85, side * 0.6], [3, 0.06, 1.6], { lean: side * 0.42, bevel: 0 })
}
function farShore() {
  // Headlands on both sides, softened by haze, with a light on the west one.
  for (const [x, z, wide, tall, seed] of [
    [-210, 190, 190, 30, 3],
    [230, 240, 210, 40, 9],
    [-330, 60, 160, 46, 21],
    [330, 60, 170, 50, 27],
  ] as const) {
    const chance = scatter(seed)
    const parts = 26
    const heights = Array.from({ length: parts + 1 }, (_, index) => {
      const share = index / parts
      return tall * Math.sin(share * Math.PI) ** 0.8 * (0.72 + chance() * 0.28)
    })
    for (let part = 0; part < parts; part += 1)
      for (const [side, deep] of [
        [-1, 34],
        [1, -34],
      ] as const) {
        const point = (index: number, up: number): Triple => [
          x - wide / 2 + (wide * index) / parts,
          up ? heights[index]! - 5 : -5,
          z + (up ? 0 : side * 34),
        ]
        const face = [point(part, 0), point(part + 1, 0), point(part + 1, 1), point(part, 1)] as const
        quad('hill', (deep < 0 ? face : [face[1], face[0], face[3], face[2]]) as never, { cell: 12 })
      }
  }
  const light = facing(-160, 178, 0, 14)
  lathe(
    'trim',
    light,
    [0, 0, 0],
    [
      [3.2, 0],
      [2.2, 17],
      [2.6, 17.2],
      [2.6, 17.8],
    ],
    16,
  )
  lathe(
    'trimRed',
    light,
    [0, 5, 0],
    [
      [2.95, 0],
      [2.72, 4],
    ],
    16,
  )
  lathe(
    'lampWarm',
    light,
    [0, 17.8, 0],
    [
      [1.5, 0],
      [1.5, 2.6],
    ],
    12,
  )
  lathe(
    'trimRed',
    light,
    [0, 20.4, 0],
    [
      [1.9, 0],
      [0, 2],
    ],
    12,
  )
}

function signs() {
  const [diner, book, hotel, surf, laundry, pawn] = houses
  const south = (one: House) => wallOf(one, 'south').wall
  neonBoard("NETTIE'S", south(diner!), [4.25, 5.1, 0.34], 0.72, 'neonPink', 'trimNavy', 'neonTeal')
  letters('DINER', south(diner!), [4.25, 3.42, 0.17], 0.36, 'trim', 'paint')
  letters('BOOKS', south(book!), [3.25, 3.42, 0.17], 0.34, 'brass', 'paint')
  neonBoard('MARLIN', facing(3.1, 10.75, 270, 0), [0, 9.4, 0], 0.74, 'neonTeal', 'trimNavy', 'neonPink', true)
  letters('MARLIN', facing(3.1, 10.75, 90, 0), [0, 9.4, 0.12], 0.74, 'neonTeal', 'neon', true)
  box('iron', south(hotel!), [1.1, 11.4, 0.5], [0.05, 0.05, 1], { bevel: 0 })
  box('iron', south(hotel!), [1.1, 7.3, 0.5], [0.05, 0.05, 1], { bevel: 0 })
  letters('HOTEL', south(hotel!), [5, 3.42, 0.17], 0.36, 'trimTeal', 'paint')
  letters('SURF', south(surf!), [2.5, 3.42, 0.17], 0.36, 'trim', 'paint')
  neonBoard('SUDS', wallOf(laundry!, 'north').wall, [7.5, 5, 0.34], 0.8, 'neonTeal', 'trimNavy', 'neonAmber')
  letters('LAUNDRY', wallOf(laundry!, 'north').wall, [7.5, 3.42, 0.17], 0.34, 'trim', 'paint')
  neonBoard('PAWN', wallOf(pawn!, 'north').wall, [7.5, 5, 0.34], 0.72, 'neonAmber', 'trimNavy', 'neonRed')
  const east = (index: number) => wallOf(houses[index]!, 'east').wall
  letters('RECORDS', east(6), [6, 3.42, 0.17], 0.34, 'brass', 'paint')
  letters('BAKERY', east(7), [5.5, 3.42, 0.17], 0.34, 'trim', 'paint')
  neonBoard('BAR', east(8), [10.5, 5, 0.34], 0.95, 'neonRed', 'trimNavy', 'neonAmber')
  letters('TAILOR', south(houses[9]!), [6, 3.42, 0.17], 0.34, 'trim', 'paint')
  cinema()
  neonBoard('NOODLES', south(houses[11]!), [6.5, 5, 0.34], 0.66, 'neonAmber', 'trimRed', 'neonRed')
  letters('KEYS', south(houses[12]!), [6, 3.42, 0.17], 0.34, 'brass', 'paint')
  letters('FLOWERS', south(houses[13]!), [5, 3.42, 0.17], 0.32, 'trim', 'paint')
  const west = (index: number) => wallOf(houses[index]!, 'west').wall
  letters('MARKET', west(14), [10, 3.42, 0.17], 0.36, 'trim', 'paint')
  neonBoard('GARAGE', west(15), [5.5, 4.35, 0.2], 0.62, 'neonAmber', 'trimNavy', 'neonRed')
  letters('GELATO', west(16), [6.5, 3.42, 0.17], 0.34, 'trim', 'paint')
}
function cinema() {
  const { wall, width } = wallOf(houses[10]!, 'south')
  const middle = width / 2
  box('trimRed', wall, [middle, 4.35, 1.1], [8.4, 0.95, 2.2], { bevel: 0.03, blocks: true })
  box('windowWarm', wall, [middle, 4.35, 2.21], [7.8, 0.66, 0.02], { bevel: 0 })
  letters('LAST TRAM', wall, [middle, 4.35, 2.25], 0.42, 'dark', 'paint')
  for (const y of [3.95, 4.76])
    tube(
      'neonAmber',
      wall,
      [
        [middle - 4.2, y, 2.23],
        [middle + 4.2, y, 2.23],
      ],
      0.02,
      5,
    )
  for (let lamp = 0; lamp < 24; lamp += 1)
    lathe(
      'lampWarm',
      wall,
      [middle - 3.9 + (lamp % 8) * 1.11, 3.84, 0.5 + Math.floor(lamp / 8) * 0.65],
      [
        [0, -0.02],
        [0.05, 0],
        [0.05, 0.05],
      ],
      8,
    )
  neonBoard('LIDO', facing(-11.5, -22.9, 90, 0), [0, 8.3, 0], 1.05, 'neonPink', 'trimNavy', 'neonAmber', true)
  letters('LIDO', facing(-11.5, -22.9, 270, 0), [0, 8.3, 0.12], 1.05, 'neonPink', 'neon', true)
}

function dress() {
  // Lamps, palms and seats alternate along the sea front.
  for (const x of [-44, -30, -16, -4, 10, 24, 38, 52]) furniture.streetLamp(x, 21.7, 180)
  for (const [index, x] of [-50, -37, -23, -10, 3.5, 17, 31, 45].entries())
    furniture.palm(x, 22.4, 6.6 + (index % 3) * 0.9, index * 17 + 5)
  for (const x of [-26.5, -13, 0, 7, 21, 27.5]) furniture.bench(x, 27.2, 0)
  for (const [index, x] of [-19, -7, 13].entries()) furniture.hedge(x, 22.1, 0, 3.4 + index * 0.3)
  for (const x of [-14, 6, 18.8]) furniture.streetLamp(x, 12.5, 0)
  for (const [index, [x, z]] of (
    [
      [-19.2, 9],
      [19.2, 9],
      [-29, -8],
      [29.2, 3],
      [-29.1, 11],
    ] as const
  ).entries())
    furniture.palm(x, z, 6 + (index % 2) * 1.1, index * 31 + 2)
  for (const x of [-15, 0, 15]) furniture.streetLamp(x, -12.5, 180)
  for (const x of [-22, -6, 12]) furniture.streetLamp(x, -21.6, 0)
  furniture.streetLamp(-28.6, 0, 90)
  furniture.streetLamp(28.6, -17, 270)
  furniture.streetLamp(-19.5, -4, 270)
  furniture.streetLamp(19.5, 0, 90)
  for (const [index, x] of [-15.2, -12.4, -9.8].entries())
    furniture.parasolTable(
      x,
      11.65,
      index % 2 ? ['awningTeal', 'awningCream'] : ['awningRed', 'awningCream'],
      index + 5,
    )
  furniture.hydrant(-6.4, 12.5)
  furniture.hydrant(19.4, -9)
  furniture.mailbox(-3.2, 12.4, 0)
  furniture.mailbox(8, -21.7, 0)
  for (const x of [8.4, 10.6, 14, 16.2]) furniture.meter(x, 12.7, 0)
  for (const z of [-14, -10, -5]) furniture.meter(-28.3, z, 90)
  for (const x of [2.8, 11.2]) furniture.planter(x, 10.75, 0, 1.3)
  furniture.planter(-7.6, 10.5, 0, 1.2)
  furniture.planter(-30.4, 6.8, 90, 1.5)
  furniture.planter(30.4, 8.5, 270, 1.5)
  for (const x of [-1.2, 0, 1.2]) for (const z of [11.6, -11.6]) furniture.bollard(x, z)
  for (const x of [-48, 48]) for (const z of [14.6, 17, 19.4]) furniture.barrier(x, z, 90)
  alley()
  // Bulbs from lamp to palm, and over the diner's tables.
  for (const [from, to] of [
    [-16, -10],
    [-10, -4],
    [-4, 3.5],
    [3.5, 10],
    [10, 17],
  ] as const)
    furniture.bulbs([from, 4.4, 21.9], [to, 4.4, 22.3], 0.55, 9)
  furniture.bulbs([-16.8, 3.9, 10.2], [-14, 4.3, 12.6], 0.3, 6)
  furniture.bulbs([-14, 4.3, 12.6], [-8.6, 3.9, 10.2], 0.4, 9)
  for (const z of [6.5, 1.5, -3.5, -8]) furniture.bulbs([-2, 4.6, z], [2, 4.6, z - 1.5], 0.4, 7)
}
function alley() {
  const wall = facing(-2, 10, 90)
  for (const at of [4, 13]) {
    box('steel', wall, [at, 3.1, 0.3], [0.9, 0.65, 0.5], { bevel: 0.02 })
    lathe(
      'iron',
      facing(-1.44, 10 - at, 90, 3.1),
      [0, 0, 0],
      [
        [0.24, -0.01],
        [0.24, 0.01],
      ],
      12,
    )
  }
  for (const side of [-1.93, 1.93])
    for (const z of [8.8, -8.6])
      tube(
        'steel',
        ground,
        [
          [side, 0.2, z],
          [side, 9, z],
        ],
        0.055,
        8,
      )
  for (const [x, z] of [
    [-1.35, -4.4],
    [-1.35, -5.9],
  ] as const) {
    const frame = facing(x, z, 90, kerb)
    box('shutterGreen', frame, [0, 0.62, 0], [1.3, 1.05, 0.95], { bevel: 0.03, solid: 'props' })
    box('rubber', frame, [0, 1.2, 0], [1.36, 0.08, 1], { bevel: 0.02, lean: 0.06 })
  }
  for (const [x, z, up] of [
    [1.45, 3, 0],
    [1.4, 3.75, 0],
    [1.42, 3.3, 0.45],
  ] as const)
    box('wood', facing(x, z, up * 30, kerb), [0, up + 0.22, 0], [0.66, 0.44, 0.6], { bevel: 0.015, solid: 'props' })
}

export function buildTown() {
  streets()
  seaFront()
  farShore()
  for (const one of houses) house(one)
  signs()
  dress()
}
