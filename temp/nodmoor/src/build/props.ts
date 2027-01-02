// The solid things that stand in the places.
import { type Prop, chance, waterLine } from '../place.ts'
import { thread } from '../places/under.ts'
import { facing, spin } from './mesh.ts'
import { type Shape, box, lathe, move, tube } from './shape.ts'

const at = (x: number, y: number, z: number) => ({ x, y, z })
/** Shapes by the picture or plain colour they wear. */
type Parts = Record<string, Shape>
const all = (...shapes: Shape[]): Shape => shapes.flat()
const boxAt = (wide: number, high: number, deep: number, x: number, y: number, z: number, cut = 0.03) =>
  move(box(wide, high, deep, cut), at(x, y, z))
/** Pulls a shape longer or flatter. */
const stretch = (shape: Shape, x: number, y: number, z: number): Shape =>
  shape.map(({ point, normal, uv }) => {
    const [nx, ny, nz] = [normal.x / x, normal.y / y, normal.z / z]
    const long = Math.hypot(nx, ny, nz) || 1
    return { point: at(point.x * x, point.y * y, point.z * z), normal: at(nx / long, ny / long, nz / long), uv }
  })
const ball = (radius: number, sides = 14) =>
  lathe(
    Array.from({ length: 9 }, (_, index) => {
      const turn = (index / 8) * Math.PI
      return [Math.max(0, Math.sin(turn) * radius), -Math.cos(turn) * radius] as const
    }),
    sides,
  )
/** The two ways cloth or wood of one colour can be named. */
const of = (style: string, kind: 'wood' | 'cloth') => style + '-' + kind

/** A street lamp that grew. It leans out over its own light like a flower. */
function lamp(): Parts {
  const stem = tube(
    [
      at(0, -0.1, 0),
      at(-0.05, 0.5, 0),
      at(-0.12, 1.2, 0),
      at(-0.1, 2, 0),
      at(0.08, 2.75, 0),
      at(0.42, 3.25, 0),
      at(0.82, 3.36, 0),
      at(1.08, 3.16, 0),
      at(1.12, 2.92, 0),
    ],
    0.065,
    7,
  )
  const foot = lathe(
    [
      [0.26, -0.05],
      [0.24, 0.12],
      [0.13, 0.2],
      [0.11, 0.5],
      [0.075, 0.62],
    ],
    8,
  )
  const shade = move(
    lathe(
      [
        [0.36, 0],
        [0.33, 0.07],
        [0.16, 0.2],
        [0.07, 0.24],
        [0.07, 0.34],
      ],
      8,
    ),
    at(1.12, 2.66, 0),
  )
  const inside = move(
    lathe(
      [
        [0.07, 0.2],
        [0.33, 0.02],
      ],
      8,
    ),
    at(1.12, 2.66, 0),
  )
  const roots = [0, 72, 144, 216, 288].map((turn) =>
    move(tube([at(0.12, 0.16, 0), at(0.36, 0.05, 0.05), at(0.58, -0.06, 0)], 0.045, 5), at(0, 0, 0), facing(turn)),
  )
  const curl = tube(
    [at(-0.1, 2, 0), at(-0.34, 2.24, 0.02), at(-0.42, 2.5, 0), at(-0.28, 2.62, 0), at(-0.2, 2.48, 0)],
    0.03,
    5,
  )
  return {
    iron: all(stem, foot, shade, inside, curl, ...roots),
    flame: move(
      lathe(
        [
          [0, -0.24],
          [0.15, -0.17],
          [0.2, 0],
          [0.14, 0.13],
          [0, 0.17],
        ],
        8,
      ),
      at(1.12, 2.54, 0),
    ),
  }
}
/** A door with no house. */
function door(style: string): Parts {
  const post = (x: number) => move(box(0.16, 2.3, 0.2, 0.03), at(x, 1.15, 0))
  return {
    plank: all(
      post(-0.6),
      post(0.6),
      move(box(1.6, 0.2, 0.28, 0.03), at(0, 2.36, 0)),
      move(box(1.5, 0.12, 0.5, 0.02), at(0, 0.04, 0.05)),
    ),
    [style + '-paint']: all(
      move(box(1.04, 2.2, 0.08, 0.02), at(0, 1.14, 0)),
      ...[-0.05, 0.05].flatMap((z) =>
        [-0.25, 0.25].flatMap((x) => [0.62, 1.62].map((y) => move(box(0.36, 0.76, 0.05, 0.03), at(x, y, z)))),
      ),
    ),
    brass: move(box(0.09, 0.09, 0.3, 0.02), at(0.4, 1.1, 0)),
  }
}

/** One wall of a bedroom, with its middle at the origin and the room in front of it. */
function wall(style: string): Parts {
  const [room, side] = style.split('-') as [string, string]
  const long = side === 'long' || side === 'window' ? 8.4 : 7
  const doll = room === 'doll'
  const trim = [
    boxAt(long, 0.28, 0.08, 0, 0.14, 0.03),
    boxAt(long + 0.05, 0.12, 0.26, 0, 3.02, -0.08),
    boxAt(long, 0.05, 0.05, 0, 1.02, 0.02, 0.01),
  ]
  if (side !== 'window')
    return { [room + 'paper']: boxAt(long, 3, 0.2, 0, 1.5, -0.1, 0), [of('wood', 'wood')]: all(...trim) }
  return {
    [room + 'paper']: boxAt(long, 3, 0.2, 0, 1.5, -0.1, 0),
    [of('wood', 'wood')]: all(
      ...trim,
      ...[2.42, 1.18].map((y) => boxAt(1.5, 0.09, 0.24, -2.1, y, 0.03)),
      ...[-2.8, -1.4].map((x) => boxAt(0.09, 1.3, 0.16, x, 1.8, 0.02)),
      boxAt(0.05, 1.2, 0.08, -2.1, 1.8, 0.03),
      boxAt(1.4, 0.05, 0.08, -2.1, 1.85, 0.03),
    ),
    [doll ? 'dawn' : 'moonlight']: boxAt(1.36, 1.2, 0.04, -2.1, 1.8, 0.01, 0),
    [of(doll ? 'ghost' : 'rust', 'cloth')]: all(...[-3, -1.2].map((x) => boxAt(0.34, 1.7, 0.1, x, 1.72, 0.12, 0.04))),
  }
}
function bed(style: string): Parts {
  const wood = of(style === 'doll' ? 'crimson' : 'wood', 'wood')
  return {
    [wood]: all(
      boxAt(1.46, 1.15, 0.12, 0, 0.58, -1.22, 0.04),
      boxAt(1.46, 0.72, 0.12, 0, 0.36, 1.2, 0.04),
      boxAt(1.36, 0.22, 2.4, 0, 0.32, 0),
      ...[-0.66, 0.66].flatMap((x) => [-1.22, 1.2].map((z) => move(ball(0.1, 8), at(x, z < 0 ? 1.2 : 0.78, z)))),
    ),
    [of('linen', 'cloth')]: all(
      boxAt(1.28, 0.2, 2.3, 0, 0.5, 0, 0.06),
      move(stretch(ball(0.3, 10), 1.7, 0.6, 0.9), at(0, 0.68, -0.86)),
    ),
    [style === 'doll' ? 'dollpatches' : 'patches']: all(
      boxAt(1.4, 0.16, 1.62, 0, 0.6, 0.36, 0.07),
      boxAt(0.1, 0.42, 1.5, 0.69, 0.42, 0.36, 0.04),
      boxAt(0.1, 0.42, 1.5, -0.69, 0.42, 0.36, 0.04),
    ),
  }
}
function desk(style: string): Parts {
  return {
    [of(style === 'doll' ? 'crimson' : 'wood', 'wood')]: all(
      boxAt(1.7, 0.08, 0.76, 0, 0.8, 0),
      ...[-0.76, 0.76].flatMap((x) => [-0.3, 0.3].map((z) => boxAt(0.1, 0.8, 0.1, x, 0.4, z, 0.02))),
      boxAt(1.5, 0.2, 0.6, 0, 0.68, 0),
    ),
    [of('mustard', 'cloth')]: move(
      lathe(
        [
          [0.2, 0],
          [0.11, 0.2],
        ],
        10,
      ),
      at(0.25, 1.16, 0.05),
    ),
    brass: all(
      move(
        lathe(
          [
            [0.12, 0],
            [0.12, 0.04],
            [0.025, 0.06],
            [0.025, 0.34],
          ],
          8,
        ),
        at(0.25, 0.84, 0.05),
      ),
      boxAt(0.12, 0.03, 0.03, 0.02, 0.7, 0.33, 0),
    ),
    [of('linen', 'cloth')]: move(box(0.42, 0.03, 0.32, 0), at(-0.35, 0.86, 0.05), facing(12)),
    [of(style === 'doll' ? 'ghost' : 'rust', 'cloth')]: all(
      move(box(0.3, 0.07, 0.22, 0.01), at(-0.56, 0.88, -0.2), facing(-14)),
      move(box(0.26, 0.06, 0.2, 0.01), at(-0.55, 0.94, -0.2), facing(6)),
    ),
  }
}
const kinds: Record<string, (style: string, prop: Prop) => Parts> = {
  lamp,
  door,
  wall,
  bed,
  desk,
  rug: (style) => ({
    [of(style === 'doll' ? 'ghost' : 'rust', 'cloth')]: stretch(
      lathe(
        [
          [1.24, 0],
          [1.24, 0.025],
          [0, 0.026],
        ],
        20,
      ),
      1.2,
      1,
      0.85,
    ),
    [of(style === 'doll' ? 'crimson' : 'mustard', 'cloth')]: stretch(
      lathe(
        [
          [0.98, 0.026],
          [0.98, 0.034],
          [0, 0.035],
        ],
        20,
      ),
      1.2,
      1,
      0.85,
    ),
    [of(style === 'doll' ? 'night' : 'dusk', 'cloth')]: stretch(
      lathe(
        [
          [0.6, 0.035],
          [0.6, 0.042],
          [0, 0.043],
        ],
        20,
      ),
      1.2,
      1,
      0.85,
    ),
  }),
  chest: (style) => ({
    [of(style === 'doll' ? 'night' : 'teal', 'wood')]: all(
      boxAt(1, 0.44, 0.66, 0, 0.24, 0),
      boxAt(1.06, 0.14, 0.72, 0, 0.53, 0, 0.05),
    ),
    brass: all(
      boxAt(0.12, 0.14, 0.05, 0, 0.42, 0.35, 0.01),
      boxAt(0.06, 0.46, 0.7, -0.36, 0.24, 0, 0),
      boxAt(0.06, 0.46, 0.7, 0.36, 0.24, 0, 0),
    ),
  }),
  shelf: (style) => ({
    [of('wood', 'wood')]: all(
      boxAt(1.1, 0.07, 0.34, 0, 1.5, 0),
      boxAt(1.1, 0.07, 0.34, 0, 0.95, 0),
      boxAt(1.1, 0.07, 0.34, 0, 0.42, 0),
      boxAt(0.07, 1.6, 0.34, -0.55, 0.8, 0),
      boxAt(0.07, 1.6, 0.34, 0.55, 0.8, 0),
    ),
    ...Object.fromEntries(
      ['rose', 'teal', 'mustard', 'dusk', 'sage'].map((colour, index) => [
        of(style === 'doll' ? 'ghost' : colour, 'cloth'),
        all(
          ...[0.46, 0.99, 1.54].map((y, row) =>
            boxAt(
              0.09,
              0.26 + chance(index, row, 700) * 0.12,
              0.2,
              -0.42 + index * 0.13 + row * 0.08,
              y + 0.15,
              0.02,
              0.01,
            ),
          ),
        ),
      ]),
    ),
  }),
  stool: () => ({
    [of('rose', 'cloth')]: move(
      lathe(
        [
          [0.2, 0],
          [0.22, 0.05],
          [0.18, 0.09],
          [0, 0.1],
        ],
        10,
      ),
      at(0, 0.44, 0),
    ),
    [of('wood', 'wood')]: all(
      ...[45, 135, 225, 315].map((turn) =>
        move(move(box(0.05, 0.46, 0.05), at(0, 0.23, 0.13)), at(0, 0, 0), facing(turn)),
      ),
    ),
  }),
  bowl: () => ({
    [of('bone', 'cloth')]: lathe(
      [
        [0.4, 0],
        [0.42, 0.1],
        [0.2, 0.2],
        [0.17, 0.44],
        [0.36, 0.58],
        [0.72, 0.78],
        [0.78, 0.94],
        [0.7, 0.94],
        [0.44, 0.74],
        [0, 0.68],
      ],
      18,
    ),
    brass: lathe(
      [
        [0.785, 0.86],
        [0.8, 0.89],
        [0.785, 0.92],
      ],
      18,
    ),
  }),
  candle: () => ({
    iron: all(
      lathe(
        [
          [0.24, 0],
          [0.22, 0.05],
          [0.05, 0.1],
          [0.045, 1.1],
          [0.16, 1.18],
          [0.16, 1.22],
        ],
        10,
      ),
    ),
    [of('linen', 'cloth')]: move(
      lathe(
        [
          [0.08, 0],
          [0.075, 0.24],
          [0, 0.26],
        ],
        8,
      ),
      at(0, 1.2, 0),
    ),
    flame: move(
      lathe(
        [
          [0, 0],
          [0.05, 0.05],
          [0.035, 0.12],
          [0, 0.2],
        ],
        6,
      ),
      at(0, 1.47, 0),
    ),
  }),
  post: () => ({
    [of('bone', 'wood')]: all(boxAt(0.11, 2.3, 0.11, 0, 1.15, 0, 0.02), boxAt(0.5, 0.08, 0.08, 0, 2.18, 0, 0.02)),
  }),
  rope: (_, { size = 1 }) => ({
    [of('linen', 'cloth')]: move(
      tube(
        [at(0, 2.13, 0), at(size * 0.25, 2.1, 0), at(size * 0.5, 2.09, 0), at(size * 0.75, 2.1, 0), at(size, 2.13, 0)],
        0.018,
        4,
      ),
      at(0, 0, 0),
      facing(0),
      1 / size,
    ),
  }),
  basket: () => ({
    [of('wood', 'wood')]: all(
      lathe(
        [
          [1.4, 0],
          [1.72, 1.1],
          [1.8, 1.14],
          [1.62, 1.16],
          [1.4, 0.5],
        ],
        16,
      ),
      ...[0.3, 0.62, 0.92].map((y) =>
        lathe(
          [
            [1.42 + y * 0.29, y],
            [1.5 + y * 0.29, y + 0.06],
            [1.42 + y * 0.29, y + 0.12],
          ],
          16,
        ),
      ),
    ),
    [of('linen', 'cloth')]: move(stretch(ball(0.95), 1.3, 0.62, 1.2), at(0.15, 0.9, 0)),
    [of('rose', 'cloth')]: move(stretch(ball(0.6), 1.3, 0.7, 1), at(-0.7, 1.2, 0.5)),
    [of('dusk', 'cloth')]: move(stretch(ball(0.5), 1.4, 0.7, 1), at(0.72, 1.24, 0.55)),
  }),
  tree: () => {
    const trunk = tube(
      [at(0, -0.1, 0), at(0.06, 0.5, 0.02), at(-0.05, 1.1, 0), at(0.02, 1.7, 0.02), at(0, 2.1, 0)],
      0.17,
      8,
    )
    return {
      [of('bone', 'wood')]: all(
        trunk,
        ...[20, 110, 200, 290].map((turn) =>
          move(tube([at(0.08, 0.34, 0), at(0.3, 0.1, 0), at(0.66, -0.08, 0.06)], 0.09, 6), at(0, 0, 0), facing(turn)),
        ),
        ...branches.map(({ x, y, z }) =>
          tube([at(0, 1.35 + y * 0.12, 0), at(x * 0.45, y * 0.72 + 0.2, z * 0.45), at(x, y, z)], 0.075, 6),
        ),
      ),
    }
  },
  shoe: () => ({
    [of('wood', 'wood')]: stretch(
      lathe(
        [
          [1, 0],
          [1.04, 0.12],
          [1, 0.3],
        ],
        20,
      ),
      0.95,
      1,
      2.1,
    ),
    [of('leather', 'cloth')]: all(
      move(stretch(ball(1, 18), 0.9, 0.9, 1.1), at(0, 0.5, 0.95)),
      move(
        stretch(
          lathe(
            [
              [0.95, 0.2],
              [0.9, 0.9],
              [0.74, 1.6],
              [0.8, 1.72],
              [0.66, 1.7],
              [0.6, 1],
            ],
            16,
          ),
          0.95,
          1,
          1.15,
        ),
        at(0, 0, -0.85),
      ),
    ),
    [of('linen', 'cloth')]: all(
      ...[0, 1, 2].map((row) =>
        move(
          tube([at(-0.5, 0, 0), at(0, 0.12, 0), at(0.5, 0, 0)], 0.06, 6),
          at(0, 1.36 - row * 0.02, 0.22 + row * 0.3),
        ),
      ),
    ),
  }),
  crayon: (style) => ({
    [of(style, 'cloth')]: move(
      all(
        lathe(
          [
            [0, -2.1],
            [0.4, -2.1],
            [0.4, 1.5],
            [0.16, 2.1],
            [0, 2.12],
          ],
          12,
        ),
      ),
      at(0, 0.42, 0),
      spin(at(1, 0, 0), 90),
    ),
    [of('linen', 'cloth')]: move(
      all(
        lathe(
          [
            [0.41, -1.7],
            [0.43, -1.68],
            [0.43, 1.0],
            [0.41, 1.02],
          ],
          12,
        ),
      ),
      at(0, 0.42, 0),
      spin(at(1, 0, 0), 90),
    ),
  }),
  marble: (style) => ({ [style + '-paint']: move(ball(0.72, 18), at(0, 0.72, 0)) }),
  button: (style) => ({
    [of(style, 'cloth')]: all(
      lathe(
        [
          [0.95, 0],
          [1, 0.08],
          [0.95, 0.2],
          [0.78, 0.2],
          [0.74, 0.13],
          [0, 0.13],
        ],
        20,
      ),
    ),
    iron: all(
      ...[
        [-0.2, -0.2],
        [0.2, -0.2],
        [-0.2, 0.2],
        [0.2, 0.2],
      ].map(([x, z]) =>
        move(
          lathe(
            [
              [0.1, 0.132],
              [0, 0.133],
            ],
            8,
          ),
          at(x!, 0, z!),
        ),
      ),
    ),
  }),
  reel: () => ({
    [of('wood', 'wood')]: all(
      lathe(
        [
          [0.95, 0],
          [0.95, 0.2],
          [0.5, 0.24],
        ],
        16,
      ),
      lathe(
        [
          [0.5, 1.56],
          [0.95, 1.6],
          [0.95, 1.8],
          [0, 1.8],
        ],
        16,
      ),
    ),
    thread: lathe(
      [
        [0.72, 0.24],
        [0.78, 0.5],
        [0.72, 0.9],
        [0.78, 1.3],
        [0.7, 1.56],
      ],
      16,
    ),
  }),
  thread: () => ({
    // Each point pulls the line towards the next one, so there are no corners.
    thread: tube(
      thread.slice(1).flatMap(([bx, bz], index) => {
        const [ax, az] = thread[index]!
        const [px, pz] = thread[Math.max(0, index - 1)]!
        const [nx, nz] = thread[Math.min(thread.length - 1, index + 2)]!
        return Array.from({ length: 9 }, (_, step) =>
          at(
            along(px, ax, bx, nx, step / 9) + Math.sin((index + step / 9) * 9) * 0.12,
            0.03,
            along(pz, az, bz, nz, step / 9),
          ),
        )
      }),
      0.036,
      5,
    ),
  }),
  leg: () => ({
    [of('wood', 'wood')]: lathe(
      [
        [1.25, 0],
        [1.3, 0.3],
        [0.9, 0.7],
        [1.15, 1.6],
        [0.8, 2.6],
        [1, 9],
      ],
      16,
    ),
  }),
  house: () => ({
    [of('rose', 'wood')]: boxAt(2, 1.5, 1.6, 0, 0.75, 0),
    [of('linen', 'cloth')]: all(
      boxAt(2.1, 0.1, 1.7, 0, 0.06, 0),
      boxAt(2.1, 0.08, 1.7, 0, 1.5, 0),
      ...[-0.81, 0.81].flatMap((z) =>
        [-0.62, 0.62].flatMap((x) => [
          boxAt(0.5, 0.06, 0.08, x, 1.14, z),
          boxAt(0.5, 0.06, 0.08, x, 0.62, z),
          boxAt(0.06, 0.54, 0.08, x - 0.24, 0.88, z),
          boxAt(0.06, 0.54, 0.08, x + 0.24, 0.88, z),
          boxAt(0.04, 0.5, 0.06, x, 0.88, z),
        ]),
      ),
    ),
    flame: all(...[-0.8, 0.8].flatMap((z) => [-0.62, 0.62].map((x) => boxAt(0.44, 0.48, 0.04, x, 0.88, z, 0)))),
    [of('night', 'wood')]: all(
      ...[-1, 1].map((side) => move(box(1.5, 0.12, 2, 0.02), at(side * 0.6, 1.98, 0), spin(at(0, 0, 1), side * -40))),
      boxAt(0.26, 0.7, 0.26, 0.5, 2.2, -0.3),
    ),
    [of('sage', 'cloth')]: boxAt(0.36, 0.56, 0.06, 0, 0.34, 0.81, 0.02),
    brass: boxAt(0.05, 0.05, 0.06, 0.1, 0.34, 0.85, 0),
  }),
}
/** A point on a smooth line from `a` to `b`, with the points before and after them. */
const along = (p: number, a: number, b: number, n: number, share: number) =>
  0.5 * (2 * a + (b - p) * share + (2 * p - 5 * a + 4 * b - n) * share ** 2 + (3 * a - p - 3 * b + n) * share ** 3)
/** Where the branches of a tree end, before it is turned. */
export const branches = [0, 1, 2, 3, 4, 5].map((index) => {
  const turn = (index / 6) * Math.PI * 2 + chance(index, 0, 720) * 0.5
  const far = 0.85 + chance(index, 1, 720) * 0.55
  return at(Math.cos(turn) * far, 2.25 + chance(index, 2, 720) * 0.75, Math.sin(turn) * far)
})
const made = new Map<string, Parts>()
export function partsOf(prop: Prop): Parts {
  const { kind, x, z, high = 0, turn = 0, size = 1, style = '' } = prop
  const name = kind + style + (kind === 'rope' ? size : '')
  const parts = made.get(name) ?? kinds[kind]!(style, prop)
  made.set(name, parts)
  return Object.fromEntries(
    Object.entries(parts).map(([material, shape]) => [material, move(shape, at(x, high, z), facing(turn), size)]),
  )
}
/** The same thing upside down under the water. */
export const reflected = (shape: Shape): Shape =>
  shape
    .map(({ point, normal, uv }) => ({
      point: { ...point, y: waterLine * 2 - point.y },
      normal: { ...normal, y: -normal.y },
      uv,
    }))
    .map((_, index, whole) => whole[index % 3 === 0 ? index : index % 3 === 1 ? index + 1 : index - 1]!)
