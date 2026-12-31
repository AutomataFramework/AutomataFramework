// Two cars of the early sixties from one set of curves: an open coupe and a hardtop. Forward is +z, wheels touch y 0.
import type { Finish } from '../../src/paint.ts'
import { box, ground, lathe, quad, tube, unit, type Triple } from '../town/sheet.ts'

const wheelAt = { side: 0.75, front: 1.36, back: -1.34, radius: 0.335 } as const
const arch = 0.4
const nose = 2.28,
  tail = -2.32
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
const smooth = (from: number, to: number, value: number) => {
  const share = clamp((value - from) / (to - from))
  return share * share * (3 - 2 * share)
}
/** Reads a curve given as points, eased between them. */
function curve(points: readonly (readonly [number, number])[]) {
  return (at: number) => {
    const next = points.findIndex(([x]) => x >= at)
    if (next === 0) return points[0]![1]
    if (next < 0) return points.at(-1)![1]
    const [x0, y0] = points[next - 1]!,
      [x1, y1] = points[next]!
    const [before] = [points[next - 2] ?? points[next - 1]!],
      after = points[next + 1] ?? points[next]!
    const share = (at - x0) / (x1 - x0)
    const slopeIn = ((y1 - before[1]) / (x1 - before[0] || 1)) * (x1 - x0),
      slopeOut = ((after[1] - y0) / (after[0] - x0 || 1)) * (x1 - x0)
    const s2 = share * share,
      s3 = s2 * share
    return y0 * (2 * s3 - 3 * s2 + 1) + slopeIn * (s3 - 2 * s2 + share) + y1 * (3 * s2 - 2 * s3) + slopeOut * (s3 - s2)
  }
}
const shoulderAt = curve([
  [-2.32, 0.92],
  [-2.1, 0.985],
  [-1.6, 0.965],
  [-1.05, 0.915],
  [-0.4, 0.875],
  [0.4, 0.87],
  [1, 0.885],
  [1.7, 0.875],
  [2.1, 0.835],
  [2.28, 0.78],
])
const deckAt = curve([
  [-2.32, 0.8],
  [-2.1, 0.86],
  [-1.6, 0.915],
  [-1.05, 0.935],
  [0.5, 0.955],
  [1, 0.955],
  [1.7, 0.915],
  [2.1, 0.86],
  [2.28, 0.79],
])
const widthAt = curve([
  [-2.32, 0.8],
  [-2.15, 0.855],
  [-1.7, 0.885],
  [-1, 0.895],
  [0, 0.89],
  [1, 0.9],
  [1.7, 0.89],
  [2.1, 0.85],
  [2.28, 0.78],
])
/** How far out the side stands at each height, as a share of the full width. */
const flankAt = curve([
  [0.18, 0.9],
  [0.27, 0.955],
  [0.42, 0.995],
  [0.56, 1],
  [0.66, 0.982],
  [0.72, 0.955],
  [0.82, 0.948],
  [0.95, 0.925],
  [1.05, 0.9],
])
function lowAt(z: number) {
  let low = 0.2 + smooth(1.95, 2.28, Math.abs(z)) * 0.1
  for (const axle of [wheelAt.front, wheelAt.back]) {
    const away = Math.abs(z - axle)
    if (away < arch) low = Math.max(low, wheelAt.radius - 0.02 + Math.sqrt(arch * arch - away * away))
  }
  return low
}
/** Places along the car, close together where the arches turn. */
const stations = [
  ...Array.from({ length: 47 }, (_, index) => tail + (index / 46) * (nose - tail)),
  ...[wheelAt.front, wheelAt.back].flatMap((axle) =>
    Array.from({ length: 19 }, (_, index) => axle + Math.cos((index / 18) * Math.PI) * arch * 0.9999),
  ),
  ...[wheelAt.front, wheelAt.back].flatMap((axle) => [axle - arch - 0.004, axle + arch + 0.004]),
].toSorted((a, b) => a - b)

/** A curved skin over a grid of points, with normals from its neighbours. */
function skin(
  finish: Finish,
  grid: readonly (readonly Triple[])[],
  flip = false,
  only?: (row: number, column: number) => boolean,
) {
  const rows = grid.length,
    columns = grid[0]!.length
  const at = (row: number, column: number) => grid[clamp(row, 0, rows - 1)]![clamp(column, 0, columns - 1)]!
  const normal = (row: number, column: number): Triple => {
    const a = at(row - 1, column),
      b = at(row + 1, column),
      c = at(row, column - 1),
      d = at(row, column + 1)
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const,
      v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]] as const
    const sign = flip ? -1 : 1
    return unit([
      sign * (u[1] * v[2] - u[2] * v[1]),
      sign * (u[2] * v[0] - u[0] * v[2]),
      sign * (u[0] * v[1] - u[1] * v[0]),
    ])
  }
  for (let row = 0; row < rows - 1; row += 1)
    for (let column = 0; column < columns - 1; column += 1) {
      if (only && !only(row, column)) continue
      const loop = [
        [row, column],
        [row + 1, column],
        [row + 1, column + 1],
        [row, column + 1],
      ] as [number, number][]
      if (flip) loop.reverse()
      quad(finish, loop.map(([r, c]) => at(r, c)) as never, { normals: loop.map(([r, c]) => normal(r, c)) as never })
    }
}
const both = (points: readonly Triple[], side: number): Triple[] => points.map(([x, y, z]) => [x * side, y, z])

function flank(z: number): Triple[] {
  const low = lowAt(z),
    high = shoulderAt(z)
  const wide = widthAt(z)
  const parts = 14
  const flare = clamp(1 - Math.abs(low - 0.2) * 6) < 1 ? 0.018 : 0
  return Array.from({ length: parts + 1 }, (_, index) => {
    const share = index / parts
    const y = low + (high - low) * share
    return [wide * flankAt(y) + flare * (1 - share) ** 5, y, z]
  })
}
/** From the shoulder over the top to the middle. */
function deck(z: number): Triple[] {
  const [edge, high] = flank(z).at(-1)!
  const middle = deckAt(z)
  const parts = 10
  return Array.from({ length: parts + 1 }, (_, index) => {
    const share = index / parts
    const x = edge * (1 - share)
    // A rolled edge, a shallow gutter, then a gently crowned panel.
    const roll = 0.03 * Math.sin(clamp(share * 5) * Math.PI)
    const y = high + (middle + 0.03 * (1 - (x / edge) ** 2) - high) * smooth(0.04, 0.4, share) + roll
    return [x, y, z]
  })
}
const cockpit = { back: -1.12, front: 0.58, wide: 0.7 } as const

function shell(open: boolean) {
  const sides = stations.map(flank)
  const tops = stations.map(deck)
  for (const side of [1, -1]) {
    skin(
      'carPaint',
      sides.map((points) => both(points, side)),
      side > 0,
    )
    const inside = (row: number) => stations[row]! >= cockpit.back - 0.02 && stations[row]! < cockpit.front
    skin(
      'carPaint',
      tops.map((points) => both(points, side)),
      side > 0,
      (row, column) => !(inside(row) && column > (open ? 1 : 1)),
    )
  }
  // Rounded closing panels at both ends.
  for (const [z, push] of [
    [nose, 0.1],
    [tail, -0.07],
  ] as const) {
    const outline = [...flank(z), ...deck(z).slice(1)]
    const rings = [0, 0.35, 0.7, 1].map((share) =>
      outline.map(([x, y]): Triple => {
        const pull = 1 - share * share * 0.12
        const bow = Math.sin((share * Math.PI) / 2) * push * (1 - (x / 0.8) ** 2 * 0.45)
        return [x * pull, 0.55 + (y - 0.55) * pull, z + bow]
      }),
    )
    const last = rings.at(-1)!
    for (const side of [1, -1]) {
      skin(
        'carPaint',
        rings.map((points) => both(points, side)),
        side * push < 0 === false,
      )
      const face = both(last, side)
      for (let index = 0; index < face.length - 1; index += 1) {
        const inner = (point: Triple): Triple => [0, point[1], z + push]
        const loop = [face[index]!, inner(face[index]!), inner(face[index + 1]!), face[index + 1]!] as const
        const out: Triple = [0, 0, Math.sign(push)]
        quad('carPaint', loop, { normals: [out, out, out, out] })
      }
    }
  }
  // The floor and the dark behind the wheels.
  box('carDark', ground, [0, 0.27, 0], [1.5, 0.1, 4.2], { bevel: 0 })
  for (const axle of [wheelAt.front, wheelAt.back])
    for (const side of [1, -1]) box('carDark', ground, [side * 0.5, 0.52, axle], [0.3, 0.6, 0.84], { bevel: 0 })
}

const along = (y: number, from: number, to: number, out: number): Triple[] =>
  Array.from({ length: 25 }, (_, index) => {
    const z = from + ((to - from) * index) / 24
    return [widthAt(z) * flankAt(y) + out, y, z]
  })
const bar = (z: number, sign: number): Triple[] =>
  [
    [-0.9, -0.3],
    [-0.88, -0.08],
    [-0.78, 0.05],
    [-0.55, 0.12],
    [0, 0.16],
    [0.55, 0.12],
    [0.78, 0.05],
    [0.88, -0.08],
    [0.9, -0.3],
  ].map(([x, out]) => [x!, 0.4, z + sign * out!])
function brightwork() {
  for (const side of [1, -1]) {
    tube('chrome', ground, both(along(0.7, -2.2, 2.16, 0.006), side), 0.014, 6)
    tube('chrome', ground, both(along(0.235, -0.86, 0.9, 0.0), side), 0.022, 6)
    // Door edges and handles.
    for (const z of [-0.46, 0.64]) {
      const line = Array.from({ length: 12 }, (_, index): Triple => {
        const y = 0.27 + (index / 11) * (shoulderAt(z) - 0.27)
        return [widthAt(z) * flankAt(y) - 0.002, y, z]
      })
      tube('carDark', ground, both(line, side), 0.005, 4)
    }
    box('chrome', ground, [side * (widthAt(-0.3) * flankAt(0.77) + 0.02), 0.775, -0.32], [0.025, 0.022, 0.17], {
      bevel: 0.006,
    })
    // Mirror.
    tube(
      'chrome',
      ground,
      both(
        [
          [0.82, 0.9, 0.42],
          [0.88, 0.99, 0.44],
        ],
        side,
      ),
      0.01,
      5,
    )
    box('chrome', ground, [side * 0.9, 1.01, 0.44], [0.13, 0.08, 0.05], { bevel: 0.02 })
    // Lamps.
    lamp(side * 0.61, 0.665, nose + 0.035, 0.105, 'carLens')
    for (const [index, x] of [0.66, 0.5].entries()) lampBack(side * x, 0.69, tail - 0.035, 0.066 - index * 0.012)
    // Bumper guards.
    box('chrome', ground, [side * 0.34, 0.42, nose + 0.2], [0.07, 0.2, 0.08], { bevel: 0.025 })
    box('chrome', ground, [side * 0.34, 0.42, tail - 0.17], [0.07, 0.2, 0.08], { bevel: 0.025 })
  }
  for (const [z, sign] of [
    [nose, 1],
    [tail, -1],
  ] as const) {
    tube('chrome', ground, bar(z, sign), 0.062, 10)
    tube(
      'chrome',
      ground,
      bar(z, sign).map(([x, y, depth]) => [x, y - 0.07, depth - sign * 0.015]),
      0.04,
      8,
    )
  }
  // Grille: a dark mouth with bright bars.
  box('carDark', ground, [0, 0.6, nose + 0.085], [0.88, 0.17, 0.05], { bevel: 0.02 })
  for (let slat = 0; slat < 5; slat += 1)
    box('chrome', ground, [0, 0.535 + slat * 0.033, nose + 0.115], [0.86, 0.009, 0.015], { bevel: 0 })
  tube(
    'chrome',
    ground,
    [
      [-0.45, 0.51, nose + 0.11],
      [0.45, 0.51, nose + 0.11],
      [0.46, 0.6, nose + 0.11],
      [0.45, 0.69, nose + 0.11],
      [-0.45, 0.69, nose + 0.11],
      [-0.46, 0.6, nose + 0.11],
    ],
    0.014,
    6,
    true,
  )
  box('carPlate', ground, [0, 0.58, tail - 0.075], [0.36, 0.13, 0.012], { bevel: 0 })
  tube(
    'chrome',
    ground,
    [
      [-0.52, 0.8, tail - 0.045],
      [0, 0.815, tail - 0.07],
      [0.52, 0.8, tail - 0.045],
    ],
    0.012,
    6,
  )
  tube(
    'chrome',
    ground,
    [
      [0, deckAt(2.1) + 0.03, 2.12],
      [0, deckAt(1.7) + 0.042, 1.7],
      [0, deckAt(1.2) + 0.034, 1.15],
    ],
    0.011,
    6,
  )
  tube(
    'steel',
    ground,
    [
      [0.45, 0.24, tail + 0.2],
      [0.45, 0.24, tail - 0.08],
    ],
    0.03,
    8,
  )
}
function lamp(x: number, y: number, z: number, radius: number, finish: Finish) {
  disc('chrome', x, y, z, [
    [radius * 1.18, -0.06],
    [radius * 1.2, 0.03],
    [radius, 0.05],
  ])
  disc(finish, x, y, z, [
    [radius, 0.04],
    [radius * 0.8, 0.065],
    [radius * 0.4, 0.08],
    [0, 0.084],
  ])
}
function lampBack(x: number, y: number, z: number, radius: number) {
  disc(
    'chrome',
    x,
    y,
    z,
    [
      [radius * 1.25, 0.05],
      [radius * 1.25, -0.02],
      [radius, -0.04],
    ],
    -1,
  )
  disc(
    'carTail',
    x,
    y,
    z,
    [
      [radius, -0.03],
      [radius * 0.7, -0.055],
      [0, -0.07],
    ],
    -1,
  )
}
/** A lathe that faces along the car. */
function disc(
  finish: Finish,
  x: number,
  y: number,
  z: number,
  profile: readonly (readonly [number, number])[],
  sign = 1,
) {
  const parts = 22
  for (let step = 0; step < profile.length - 1; step += 1) {
    const [near, low] = profile[step]!,
      [far, high] = profile[step + 1]!
    const slope = unit([(high - low) * sign, 0, (near - far) * 1])
    for (let part = 0; part < parts; part += 1) {
      const point = (index: number, radius: number, out: number): Triple => {
        const angle = (index / parts) * Math.PI * 2
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z + out]
      }
      const normal = (index: number): Triple => {
        const angle = (index / parts) * Math.PI * 2
        return [Math.cos(angle) * slope[0], Math.sin(angle) * slope[0], slope[2] * sign]
      }
      const loop = [
        point(part, near, low),
        point(part + 1, near, low),
        point(part + 1, far, high),
        point(part, far, high),
      ] as const
      const normals = [normal(part), normal(part + 1), normal(part + 1), normal(part)] as const
      if (sign > 0) quad(finish, loop, { normals })
      else
        quad(finish, [loop[1], loop[0], loop[3], loop[2]], {
          normals: [normals[1], normals[0], normals[3], normals[2]],
        })
    }
  }
}

function cabin() {
  // Door linings, a dash, two bench seats and a wheel.
  for (const side of [1, -1]) {
    box('carSeat', ground, [side * 0.735, 0.62, -0.27], [0.05, 0.52, 1.7], { bevel: 0.02 })
    box('chrome', ground, [side * 0.7, 0.68, -0.1], [0.03, 0.03, 0.5], { bevel: 0.008 })
  }
  box('carDark', ground, [0, 0.34, -0.25], [1.44, 0.06, 1.7], { bevel: 0 })
  box('carPaint', ground, [0, 0.84, 0.5], [1.42, 0.17, 0.2], { bevel: 0.05 })
  box('carSeat', ground, [0, 0.935, 0.5], [1.44, 0.045, 0.26], { bevel: 0.02 })
  for (const x of [0.27, 0.43])
    disc(
      'carDark',
      x,
      0.85,
      0.395,
      [
        [0.06, 0],
        [0.058, -0.012],
        [0, -0.012],
      ],
      -1,
    )
  bench(-0.32, 0.46)
  bench(-1.0, 0.44)
  box('carSeat', ground, [0, 0.63, -1.2], [1.4, 0.6, 0.12], { bevel: 0.05 })
  const hub: Triple = [0.36, 0.85, 0.23]
  const ring = Array.from({ length: 22 }, (_, index): Triple => {
    const angle = (index / 22) * Math.PI * 2
    return [hub[0] + Math.cos(angle) * 0.185, hub[1] + Math.sin(angle) * 0.17, hub[2] - Math.sin(angle) * 0.075]
  })
  tube('carSeat', ground, ring, 0.013, 7, true)
  for (const spoke of [0, 11]) tube('chrome', ground, [hub, ring[spoke]!], 0.008, 5)
  tube('chrome', ground, [hub, [0.36, 0.8, 0.42]], 0.022, 8)
}
function bench(z: number, high: number) {
  for (const x of [-0.35, 0.35]) {
    box('carSeat', ground, [x, high, z + 0.12], [0.66, 0.16, 0.5], { bevel: 0.06 })
    box('carSeat', ground, [x, high + 0.27, z - 0.16], [0.66, 0.5, 0.14], { bevel: 0.055, lean: -0.2 })
    for (let rib = -2; rib <= 2; rib += 1)
      box('carTrim', ground, [x + rib * 0.115, high + 0.27, z - 0.085], [0.012, 0.36, 0.008], { bevel: 0, lean: -0.2 })
  }
}

const line = (z: number, y: number, wide: number, bow: number) =>
  Array.from({ length: 13 }, (_, index): Triple => {
    const share = index / 6 - 1
    return [share * wide, y, z - bow * share * share]
  })
function windscreen() {
  const foot = 0.62,
    top = 0.2
  const low = line(foot, 0.955, 0.74, 0.16),
    high = line(top, 1.31, 0.62, 0.12)
  tube('chrome', ground, high, 0.017, 7)
  tube('chrome', ground, low, 0.014, 6)
  for (const end of [0, 12]) tube('chrome', ground, [low[end]!, high[end]!], 0.02, 7)
  box('chrome', ground, [0, 1.24, top + 0.0], [0.2, 0.05, 0.03], { bevel: 0.012 })
  return [low, high] as const
}
function hardtop() {
  const profile: [number, number, number][] = [
    [0.64, 0.955, 0.735],
    [0.4, 1.13, 0.685],
    [0.14, 1.3, 0.62],
    [-0.05, 1.365, 0.6],
    [-0.4, 1.39, 0.6],
    [-0.75, 1.37, 0.605],
    [-0.95, 1.31, 0.62],
    [-1.2, 1.12, 0.68],
    [-1.42, 0.95, 0.74],
  ]
  const grid = profile.map(([z, y, wide]) =>
    Array.from({ length: 13 }, (_, index): Triple => {
      const share = index / 6 - 1
      return [share * wide, y + 0.035 * (1 - share * share) - 0.02 * share ** 8, z]
    }),
  )
  skin('carGlass', grid.slice(0, 3), true)
  skin('carPaint', grid.slice(2, 7), true)
  skin('carGlass', grid.slice(6), true)
  for (const side of [1, -1]) {
    const edge = profile.map(([z, y, wide]): Triple => [side * wide, y - 0.02, z])
    const low = profile.map(([z]): Triple => [side * 0.8, 0.9, z])
    skin('carGlass', [low, edge], side > 0)
    tube('carPaint', ground, edge, 0.032, 7)
    tube(
      'chrome',
      ground,
      edge.map(([x, y, z]): Triple => [x + side * 0.02, y - 0.03, z]),
      0.01,
      5,
    )
    for (const [a, b] of [
      [0.02, -0.02],
      [-0.5, -0.46],
    ] as const)
      tube(
        'chrome',
        ground,
        [
          [side * 0.8, 0.9, a],
          [side * 0.62, 1.33, b],
        ],
        0.014,
        5,
      )
    tube(
      'carPaint',
      ground,
      [
        [side * 0.78, 0.92, -1.3],
        [side * 0.7, 1.1, -1.13],
        [side * 0.63, 1.31, -0.92],
      ],
      0.07,
      8,
    )
  }
  box('carDark', ground, [0, 0.8, -0.3], [1.36, 0.3, 1.7], { bevel: 0 })
}

export function coupe() {
  shell(true)
  brightwork()
  cabin()
  windscreen()
}
export function sedan() {
  shell(false)
  brightwork()
  hardtop()
}
/** Lies on its side, axle along x after the writer turns it. */
export function wheel() {
  const r = wheelAt.radius
  const half = 0.095
  lathe(
    'rubber',
    ground,
    [0, 0, 0],
    [
      [r * 0.62, -half],
      [r * 0.9, -half],
      [r * 0.985, -half * 0.7],
      [r, -half * 0.3],
      [r, half * 0.3],
      [r * 0.985, half * 0.7],
      [r * 0.9, half],
      [r * 0.62, half],
    ],
    30,
  )
  lathe(
    'carWhite',
    ground,
    [0, 0.003, 0],
    [
      [r * 0.86, half],
      [r * 0.66, half],
    ],
    30,
  )
  lathe(
    'chrome',
    ground,
    [0, 0, 0],
    [
      [r * 0.64, half + 0.002],
      [r * 0.6, half + 0.012],
      [r * 0.54, half - 0.015],
      [r * 0.4, half - 0.01],
      [r * 0.34, half + 0.02],
      [r * 0.2, half + 0.045],
      [0, half + 0.052],
    ],
    26,
  )
  lathe(
    'carDark',
    ground,
    [0, 0, 0],
    [
      [0, -half + 0.01],
      [r * 0.62, -half + 0.01],
    ],
    20,
  )
}
/** Plain hulls that only throw a shadow, since the game's own car shader draws none. */
export const coupeShade = () => shell(true)
export function sedanShade() {
  shell(false)
  hardtop()
}
