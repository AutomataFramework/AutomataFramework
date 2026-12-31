// The shapes of everything that moves.
import { facing, spin } from '../build/mesh.ts'
import { type Shape, box, circle, flat, lathe, move, ring, slab, tube } from '../build/shape.ts'
import { grain, softBand, softDisc, softShaft, speckle } from '../build/finishes.ts'
import { at, beamHeight, doorHeight } from '../rules/plan.ts'
import { stoneSize } from '../rules/hands.ts'
import { oculus } from '../set/dome.ts'
import { brass, bronze, crystal, glass, iron } from './metal.ts'
import type { Pieces } from './pieces.ts'

const mirrorRadius = 0.27
const upright = spin(at(1, 0, 0), 90)

/** A disc with enough rings and spokes for a reflection to bend across it. It faces +z and swells a little. */
function dish(radius: number, rings = 9, spokes = 28): Shape {
  const rows = Array.from({ length: rings + 1 }, (_, index) => {
    const share = 1 - index / rings
    return [radius * share, 0.02 * (1 - share * share)] as const
  })
  return move(lathe(rows, spokes, 89), at(0, 0, 0), upright)
}

const foot = lathe(
  [
    [0.17, 0],
    [0.175, 0.012],
    [0.165, 0.026],
    [0.12, 0.036],
    [0.06, 0.06],
    [0.032, 0.1],
    [0.022, 0.15],
    [0.018, 0.4],
    [0.03, 0.42],
    [0.03, 0.445],
    [0.018, 0.46],
    [0.016, 0.8],
    [0.034, 0.83],
    [0.02, 0.87],
  ],
  20,
  50,
)
/** A fork that holds the mirror by its sides. It turns with the glass. */
const fork = [
  ...tube(
    circle(mirrorRadius + 0.05, 22, Math.PI * 0.98, Math.PI * 2.02).map(({ x, y }) => at(x, y, 0)),
    0.011,
    8,
  ),
  ...[-1, 1].flatMap((side) =>
    move(
      lathe(
        [
          [0, -0.03],
          [0.02, -0.028],
          [0.026, 0],
          [0.02, 0.028],
          [0, 0.03],
        ],
        12,
      ),
      at(side * (mirrorRadius + 0.05), 0, 0),
      spin(at(0, 0, 1), 90),
    ),
  ),
]
const frame = [
  ...ring(mirrorRadius + 0.012, 0.019, 36, 8),
  ...Array.from({ length: 12 }, (_, index) => {
    const angle = (index * Math.PI) / 6
    const out = mirrorRadius + 0.035
    return move(
      lathe(
        [
          [0, -0.014],
          [0.014, 0],
          [0, 0.014],
        ],
        6,
      ),
      at(Math.cos(angle) * out, Math.sin(angle) * out, 0),
    )
  }).flat(),
]
const faces = [...move(dish(mirrorRadius), at(0, 0, 0.006)), ...move(dish(mirrorRadius), at(0, 0, -0.006), facing(180))]
const head = at(0, beamHeight, 0)

/** Evenly spaced points round the upright line. */
const belt = (count: number, radius: number, y: number, turn = 0) =>
  Array.from({ length: count }, (_, index) => {
    const angle = ((index + turn) * Math.PI * 2) / count
    return at(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
  })

function gem(): Shape {
  const [wide, high] = [0.13, 0.21]
  const [upper, lower] = [belt(8, wide, high * 0.35), belt(8, wide, -high * 0.35)]
  const shape: Shape = []
  for (let index = 0; index < 8; index += 1) {
    const next = (index + 1) % 8
    shape.push(...flat([upper[index]!, at(0, high, 0), upper[next]!]))
    shape.push(...flat([lower[index]!, upper[index]!, upper[next]!, lower[next]!]))
    shape.push(...flat([lower[next]!, at(0, -high, 0), lower[index]!]))
  }
  return shape
}

/** One half of a door, seen from the south. `side` is -1 for the left leaf. Its x runs from the middle outward. */
function leaf(side: number) {
  const [wide, high] = [0.8, doorHeight]
  const slabOf = move(box(wide, high, 0.16, 0.012), at((side * wide) / 2, high / 2, 0))
  const gilt: Shape = []
  for (const face of [-1, 1]) {
    const z = face * 0.085
    const half = (radius: number, thick: number) =>
      tube(
        circle(radius, 24, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : (Math.PI * 3) / 2).map(
          ({ x, y }) => at(x + side * 0.012, y + beamHeight, z),
        ),
        thick,
        8,
      )
    gilt.push(...half(0.2, 0.016), ...half(0.3, 0.01))
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = ((ray + 0.5) / 8) * 180 - 90 + (side > 0 ? 0 : 180)
      const long = ray % 2 ? 0.2 : 0.32
      gilt.push(
        ...move(
          slab(
            [
              [0.33, -0.022],
              [0.33 + long, 0],
              [0.33, 0.022],
            ],
            0.02,
          ),
          at(0, beamHeight, z),
          spin(at(0, 0, 1), angle),
        ),
      )
    }
    for (const y of [0.14, 0.24, doorHeight - 0.62])
      gilt.push(...move(box(wide - 0.1, 0.018, 0.02, 0.004), at((side * wide) / 2, y, z)))
  }
  return [
    {
      shape: slabOf,
      finish: { dull: { colour: [0.36, 0.33, 0.3], texture: speckle } },
    },
    { shape: gilt, finish: { polish: brass } },
  ] as const
}

function gate(): Shape {
  const shape: Shape = []
  for (let bar = 0; bar < 9; bar += 1) {
    const z = -0.68 + bar * 0.17
    shape.push(...tube([at(0, 0.04, z), at(0, 2.14, z)], 0.016, 8))
    shape.push(
      ...move(
        lathe(
          [
            [0, -0.1],
            [0.026, -0.04],
            [0, 0],
          ],
          6,
        ),
        at(0, 0.08, z),
      ),
    )
    if (bar < 8) shape.push(...move(ring(0.062, 0.008, 16, 6), at(0, 1.2, z + 0.085), facing(90)))
  }
  for (const y of [0.32, 1.12, 1.28, 2.06]) shape.push(...move(box(0.035, 0.03, 1.5, 0.004), at(0, y, 0)))
  return shape
}

function cartWood(): Shape {
  const shape = [...move(box(0.8, 0.07, 0.6, 0.012), at(0, 0.27, 0))]
  for (const side of [-1, 1])
    shape.push(
      ...move(box(0.84, 0.13, 0.05, 0.012), at(0, 0.27, side * 0.27)),
      ...move(box(0.05, 0.13, 0.6, 0.012), at(side * 0.4, 0.27, 0)),
    )
  return shape
}
function cartMetal(): Shape {
  const shape: Shape = []
  for (const x of [-0.24, 0.24]) {
    shape.push(...tube([at(x, 0.15, -0.27), at(x, 0.15, 0.27)], 0.016, 8))
    for (const z of [-0.24, 0.24]) {
      shape.push(...move(ring(0.082, 0.014, 20, 6), at(x, 0.15, z)))
      for (let spoke = 0; spoke < 3; spoke += 1) {
        const angle = (spoke * Math.PI) / 3
        const [a, b] = [Math.cos(angle) * 0.08, Math.sin(angle) * 0.08]
        shape.push(...tube([at(x - a, 0.15 - b, z), at(x + a, 0.15 + b, z)], 0.007, 5))
      }
    }
  }
  return shape
}

/** One leaf of the shutter in the roof. It hangs from the rim at x = 0 and points to the middle. */
function shutter() {
  const half = Math.PI / 8
  const r = oculus.radius + 0.04
  const outline = [
    [0, -Math.sin(half) * r],
    [r * Math.cos(half), 0],
    [0, Math.sin(half) * r],
  ] as const
  return move(slab(outline, 0.02), at(0, 0, 0), spin(at(1, 0, 0), -90))
}

/** A card one metre long along x and one metre high along y, seen from both sides. */
const card = (): Shape => {
  const face = [
    { point: at(0, -0.5, 0), normal: at(0, 0, 1), uv: [0, 0] },
    { point: at(1, -0.5, 0), normal: at(0, 0, 1), uv: [1, 0] },
    { point: at(1, 0.5, 0), normal: at(0, 0, 1), uv: [1, 1] },
    { point: at(0, 0.5, 0), normal: at(0, 0, 1), uv: [0, 1] },
  ] as const
  return [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2].map((index) => face[index]!)
}

const hoop = (radius: number, thick: number) => ({
  shape: ring(radius, thick, 72, 8),
  finish: { polish: brass },
})
/** Marks round a hoop, like the hours of a sundial. */
const marks = (radius: number, count: number) =>
  Array.from({ length: count }, (_, index) =>
    move(box(index % 6 ? 0.05 : 0.11, 0.012, 0.05), at(radius, 0, 0)).map(({ point, normal, uv }) => {
      const angle = (index / count) * Math.PI * 2
      const [c, s] = [Math.cos(angle), Math.sin(angle)]
      return {
        point: at(point.x * c - point.y * s, point.x * s + point.y * c, point.z),
        normal: at(normal.x * c - normal.y * s, normal.x * s + normal.y * c, normal.z),
        uv,
      }
    }),
  ).flat()

export const pieces = (): Pieces => ({
  stand: [{ shape: foot, finish: { polish: brass } }],
  mirror: [
    { shape: [...frame, ...fork], finish: { polish: brass } },
    { shape: faces, finish: { polish: glass } },
  ],
  prism: [
    {
      shape: [
        ...foot,
        ...move(ring(0.1, 0.01, 24, 8), at(0, 0.98, 0), upright),
        ...[0, 1, 2].flatMap((leg) => {
          const angle = (leg * Math.PI * 2) / 3
          return tube(
            [
              at(0, 0.86, 0),
              at(Math.cos(angle) * 0.13, 0.96, Math.sin(angle) * 0.13),
              at(Math.cos(angle) * 0.145, 1.13, Math.sin(angle) * 0.145),
            ],
            0.008,
            6,
          )
        }),
      ],
      finish: { polish: brass },
    },
    { shape: move(gem(), head), finish: { polish: crystal } },
  ],
  stone: [
    {
      shape: move(box(stoneSize, stoneSize, stoneSize, 0.035), at(0, stoneSize / 2, 0)),
      finish: { dull: { colour: [0.6, 0.5, 0.37], texture: speckle } },
    },
    {
      shape: [-1, 1].flatMap((side) =>
        [facing(0), facing(90)].flatMap((turn) =>
          move(move(ring(0.15, 0.014, 28, 8), at(0, stoneSize / 2, side * stoneSize * 0.5)), at(0, 0, 0), turn),
        ),
      ),
      finish: { polish: bronze },
    },
  ],
  leafLeft: leaf(-1),
  leafRight: leaf(1),
  gate: [{ shape: gate(), finish: { polish: iron } }],
  plate: [
    {
      shape: move(box(0.84, 0.05, 0.84, 0.012), at(0, 0.02, 0)),
      finish: { polish: bronze },
    },
    {
      shape: [
        ...move(ring(0.3, 0.012, 40, 8), at(0, 0.046, 0), upright),
        ...move(ring(0.16, 0.01, 32, 8), at(0, 0.046, 0), upright),
      ],
      finish: { polish: brass },
    },
  ],
  cart: [
    {
      shape: cartWood(),
      finish: { dull: { colour: [0.27, 0.13, 0.06], texture: grain } },
    },
    { shape: cartMetal(), finish: { polish: bronze } },
    {
      shape: move(foot, at(0, 0.3, 0), undefined, 0.67),
      finish: { polish: brass },
    },
  ],
  outer: [hoop(1.75, 0.035), { shape: marks(1.68, 48), finish: { polish: bronze } }],
  middle: [hoop(1.45, 0.028), { shape: marks(1.4, 24), finish: { polish: bronze } }],
  inner: [hoop(1.15, 0.024)],
  sun: [
    {
      shape: lathe(
        Array.from(
          { length: 13 },
          (_, index) =>
            [Math.cos((index / 12 - 0.5) * Math.PI) * 0.26, Math.sin((index / 12 - 0.5) * Math.PI) * 0.26] as const,
        ),
        28,
        60,
      ),
      finish: { polish: brass },
    },
  ],
  shutter: [{ shape: shutter(), finish: { polish: bronze } }],
  ember: [
    {
      shape: move(
        lathe(
          [
            [0.12, 0],
            [0.09, 0.03],
            [0, 0.045],
          ],
          28,
        ),
        at(0, 0, 0),
        upright,
      ),
      finish: { flat: true },
    },
  ],
  core: [
    {
      shape: move(tube([at(0, 0, 0), at(1, 0, 0)], 1, 8), at(0, 0, 0)),
      finish: { flat: true },
    },
  ],
  mark: [
    {
      shape: move(ring(0.2, 0.008, 40, 6), at(0, 0.03, 0), upright),
      finish: { flat: true },
    },
  ],
  halo: [{ shape: card(), finish: { veil: softBand } }],
  flare: [{ shape: move(card(), at(-0.5, 0, 0)), finish: { veil: softDisc } }],
  shaft: [{ shape: card(), finish: { veil: softShaft } }],
})
