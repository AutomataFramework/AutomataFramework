// What stands about: giant jars, cypresses, olives, domed kilns, small white houses, bushes, grass and flowers.
import type { BuiltMesh } from '@automataframework/3d'
import { type Vector3D, seededRandom } from '@automataframework/core'
import { courseEnd, nodeAt, paths, place3D } from '../course.ts'
import { loopView } from '../rules/chase.ts'
import { bellows, kiln, kilnAside, kilnDeep, lamps } from '../things.ts'
import { type Block, bankAt, blockAt, blocks, hillAt, hillsFront, topAt } from './ground.ts'
import { type Point, pack, sheet, unit } from './mesh.ts'
import { lip } from './land.ts'

const random = seededRandom(4021)
const between = (low: number, high: number) => low + random() * (high - low)
const pick = <Value>(all: readonly Value[]) => all[Math.floor(random() * all.length)]!
const plus = (a: Vector3D, b: Vector3D, share = 1) => ({
  x: a.x + b.x * share,
  y: a.y + b.y * share,
  z: a.z + b.z * share,
})
type Group = { x: number; meshes: BuiltMesh[] }

type Crown = { material: string; wide: number; high: number; cards: number; card: number; taper?: number }
/** Crossed cards of leaves over a round crown. Their light comes from the crown's shape, so it reads as one mass. */
function crown(centre: Vector3D, { material, wide, high, cards, card, taper = 0 }: Crown): BuiltMesh {
  const points: Point[] = []
  const frames: [Vector3D, Vector3D][] = []
  for (let index = 0; index < cards; index++) {
    const out = unit({ x: between(-1, 1), y: between(-1, 1), z: between(-1, 1) })
    const far = 0.5 + 0.5 * Math.sqrt(random())
    const slim = 1 - taper * (0.5 + 0.5 * out.y * far)
    const at = {
      x: centre.x + out.x * wide * far * slim,
      y: centre.y + out.y * high * far,
      z: centre.z + out.z * wide * far * slim,
    }
    const across = unit({ x: between(-1, 1), y: between(-0.35, 0.35), z: between(-0.6, 0.6) })
    const up = unit({ x: between(-0.5, 0.5), y: 1, z: between(-0.5, 0.5) })
    const size = card * between(0.75, 1.25) * (1 - taper * 0.3)
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => plus(plus(at, across, x! * size), up, y! * size))
    const face = unit({
      x: across.y * up.z - across.z * up.y,
      y: across.z * up.x - across.x * up.z,
      z: across.x * up.y - across.y * up.x,
    })
    // Two sides, because the back of a triangle is not drawn.
    for (const [side, order] of [
      [1, [0, 1, 2, 0, 2, 3]],
      [-1, [0, 2, 1, 0, 3, 2]],
    ] as const)
      for (const corner of order) {
        const place = corners[corner]!
        const round = unit({
          x: (place.x - centre.x) / wide,
          y: (place.y - centre.y) / high + 0.35,
          z: (place.z - centre.z) / wide,
        })
        points.push({
          at: place,
          u: corner === 1 || corner === 2 ? 1 : 0,
          v: corner > 1 ? 1 : 0,
          sky: 0.35 + far * 0.35 + out.y * 0.25,
        })
        frames.push([unit(plus(round, face, side * 0.5)), across])
      }
  }
  return pack(material, points, frames)
}
type Row = readonly [up: number, wide: number]
/** Turns an outline round a middle line. */
function lathe(
  material: string,
  x: number,
  foot: number,
  z: number,
  rows: readonly Row[],
  around = 24,
  turns = 1,
): BuiltMesh {
  const tall = rows.at(-1)![0]
  return sheet(material, around, rows.length - 1, (column, row): Point => {
    const [up, wide] = rows[Math.min(Math.max(row, 0), rows.length - 1)]!
    const angle = (column / around) * Math.PI * 2
    return {
      at: place3D(
        x + Math.sin(angle) * wide,
        foot + up + (row < 0 ? -0.05 : row >= rows.length ? 0.05 : 0),
        z + Math.cos(angle) * wide,
      ),
      u: (column / around) * turns,
      v: 0.01 + (up / tall) * 0.98,
      sky: 0.45 + 0.4 * (up / tall),
    }
  })
}
const jarShape = (size: number): Row[] =>
  (
    [
      [0, 0.34],
      [0.06, 0.38],
      [0.3, 0.6],
      [0.62, 0.8],
      [0.95, 0.86],
      [1.25, 0.78],
      [1.5, 0.56],
      [1.66, 0.4],
      [1.76, 0.38],
      [1.84, 0.46],
      [1.9, 0.48],
      [1.92, 0.4],
      [1.8, 0.33],
    ] as const
  ).map(([up, wide]) => [up * size, wide * size] as const)
const jarGlazes = ['jar-blue', 'jar-milk', 'jar-green'] as const
const jar = (x: number, foot: number, z: number, size: number, glaze: string = pick(jarGlazes)) =>
  lathe(glaze, x, foot - 0.05, z, jarShape(size), 28)

/** A flat-sided block, turned about its middle. */
function box(
  material: string,
  x: number,
  foot: number,
  z: number,
  wide: number,
  high: number,
  long: number,
  turn: number,
  size = 4,
) {
  const [c, n] = [Math.cos(turn), Math.sin(turn)]
  const corner = (across: number, up: number, out: number) =>
    place3D(x + across * c + out * n, foot + up, z + out * c - across * n)
  const [w, l] = [wide / 2, long / 2]
  const face = (
    from: readonly number[],
    along: readonly number[],
    up: readonly number[],
    across: number,
    tall: number,
  ) =>
    sheet(material, 1, 1, (column, row): Point => ({
      at: corner(
        from[0]! + along[0]! * column + up[0]! * row,
        from[1]! + along[1]! * column + up[1]! * row,
        from[2]! + along[2]! * column + up[2]! * row,
      ),
      u: (column * across) / size,
      v: (row * tall) / size,
      sky: 0.55 + row * 0.3,
    }))
  return [
    face([-w, 0, l], [wide, 0, 0], [0, high, 0], wide, high),
    face([w, 0, -l], [-wide, 0, 0], [0, high, 0], wide, high),
    face([w, 0, l], [0, 0, -long], [0, high, 0], long, high),
    face([-w, 0, -l], [0, 0, long], [0, high, 0], long, high),
    face([-w, high, l], [wide, 0, 0], [0, 0, -long], wide, long),
  ]
}
function house(x: number, foot: number, z: number, size: number, turn: number): BuiltMesh[] {
  const [wide, high, long] = [4.4 * size, 3.3 * size, 3.8 * size]
  const [c, n] = [Math.cos(turn), Math.sin(turn)]
  const corner = (across: number, up: number, out: number) =>
    place3D(x + across * c + out * n, foot + up, z + out * c - across * n)
  const roof = ([1, -1] as const).map((side) =>
    sheet('pantile', 1, 1, (column, row): Point => ({
      at: corner(
        side * (column - 0.5) * wide * 1.16,
        high - 0.15 + row * 1.35 * size,
        side * (long / 2 + 0.4) * (1 - row),
      ),
      u: (column * wide) / 3,
      v: (row * long) / 6,
      sky: 0.95,
    })),
  )
  const dark = [-0.27, 0.27].map((across) =>
    sheet('shade', 1, 1, (column, row): Point => ({
      at: corner(across * wide + (column - 0.5) * 0.75 * size, (1.1 + row * 1.15) * size, long / 2 + 0.03),
      u: column,
      v: row,
      sky: 0.4,
    })),
  )
  return [...box('lime', x, foot - 3, z, wide, high + 3, long, turn), ...roof, ...dark]
}
/** A potter's kiln: a tiled dome with a tall chimney and a dark mouth. */
function dome(x: number, foot: number, z: number, size: number): BuiltMesh[] {
  const shell: Row[] = [
    [-2, 1],
    [0, 1],
    [0.35, 1.02],
    [0.7, 0.98],
    ...Array.from({ length: 9 }, (_, index): Row => {
      const turn = ((index + 1) / 9.6) * (Math.PI / 2)
      return [0.7 + Math.sin(turn) * 0.92, Math.cos(turn) * 0.98]
    }),
  ].map(([up, wide]) => [up! * size, wide! * size] as const)
  const chimney: Row[] = [
    [1.3, 0.3],
    [2.5, 0.23],
    [2.5, 0.3],
    [2.68, 0.3],
    [2.7, 0.18],
    [2.5, 0.16],
  ].map(([up, wide]) => [up! * size, wide! * size] as const)
  const band: Row[] = [
    [0.52, 1.03],
    [0.55, 1.08],
    [0.78, 1.07],
    [0.82, 1],
  ].map(([up, wide]) => [up! * size, wide! * size] as const)
  const mouth = sheet('shade', 10, 3, (column, row): Point => {
    const turn = (column / 10) * Math.PI
    const far = 0.42 * size * (row / 3)
    return {
      at: place3D(x - Math.cos(turn) * far, foot + 0.1 + Math.sin(turn) * far * 1.25, z + size * 1.045 + 0.02),
      u: column / 10,
      v: row / 3,
      sky: 0.3,
      normal: { x: 0, y: 0, z: 1 },
    }
  })
  return [
    lathe('lime', x, foot, z, shell, 28, 3),
    lathe('pantile', x, foot, z, chimney, 14, 1),
    lathe('jar-blue', x, foot, z, band, 28, 2),
    mouth,
  ]
}
function tree(x: number, foot: number, z: number, kind: 'cypress' | 'olive', size: number): BuiltMesh[] {
  if (kind === 'cypress')
    return [
      crown(place3D(x, foot + size * 0.54, z), {
        material: 'decal-cypress',
        wide: size * 0.15,
        high: size * 0.5,
        cards: 96,
        card: size * 0.075,
        taper: 0.62,
      }),
    ]
  const top = foot + size * 0.72
  return [
    lathe(
      'bark',
      x,
      foot - 0.3,
      z,
      [
        [0, size * 0.1],
        [size * 0.25, size * 0.065],
        [size * 0.7, size * 0.05],
      ],
      8,
    ),
    crown(place3D(x, top, z), {
      material: 'decal-olive',
      wide: size * 0.48,
      high: size * 0.36,
      cards: 100,
      card: size * 0.13,
    }),
  ]
}

/** Two crossed cards that stand on the ground. */
function tuft(material: string, x: number, foot: number, z: number, wide: number, tall: number): BuiltMesh {
  const points: Point[] = []
  const frames: [Vector3D, Vector3D][] = []
  for (const turn of [between(-0.35, 0.35), between(0.7, 1.3)]) {
    const [c, n] = [Math.cos(turn) * wide, Math.sin(turn) * wide]
    const corners = [
      [-1, 0, 0, 0],
      [1, 0, 1, 0],
      [1, 1, 1, 1],
      [-1, 1, 0, 1],
    ].map(([side, up, u, v]) => ({
      at: place3D(x + side! * c, foot - 0.04 + up! * tall, z + side! * n),
      u: u!,
      v: 0.01 + v! * 0.98,
      sky: 0.6 + up! * 0.4,
    }))
    for (const order of [
      [0, 1, 2, 0, 2, 3],
      [0, 2, 1, 0, 3, 2],
    ])
      for (const corner of order) {
        points.push(corners[corner]!)
        frames.push([
          { x: 0, y: 0.92, z: 0.39 },
          { x: 1, y: 0, z: 0 },
        ])
      }
  }
  return pack(material, points, frames)
}

/** Nothing tall stands behind a loop, because she has to be found at the top of it. */
const behindLoop = (x: number, z: number) =>
  z > -62 &&
  paths.some(({ loops }) =>
    loops.some(({ x: middle, radius }) => Math.abs(x - middle) < radius * 1.3 * (1 - z / (radius * loopView)) + 5),
  )
/** Nor in a gap, where a roof would look like somewhere to land. */
const overGap = (x: number) => [-14, 0, 14].some((side) => !blockAt(x + side))
const byKiln = (x: number) => Math.abs(x - kiln.at.x - kilnAside) < 14
function dress(block: Block, groups: Group[]) {
  const add = (x: number, ...meshes: BuiltMesh[]) => groups.push({ x, meshes })
  const steady = (x: number) => !byKiln(x) && Math.abs(topAt(block, x + 1.5) - topAt(block, x - 1.5)) < 1
  const [from, to] = [block.from + 1, block.to - 1]
  // Near edge: grass and flowers pass in front of her feet.
  for (let x = from; x < to; x += between(0.5, 1.7)) {
    const flowers = random() < 0.34
    add(
      x,
      tuft(
        flowers ? 'decal-bloom' : 'decal-tuft',
        x,
        topAt(block, x),
        between(1.45, lip - 0.05),
        0.34,
        flowers ? 0.62 : between(0.3, 0.5),
      ),
    )
  }
  for (let x = from; x < to; x += between(0.35, 1.1)) {
    const z = between(-1.9, -10)
    const flowers = random() < 0.4
    const size = between(0.45, 0.85)
    add(x, tuft(flowers ? 'decal-bloom' : 'decal-tuft', x, bankAt(block, x, z), z, size * 0.7, size))
  }
  for (let x = from + 3; x < to - 3; x += between(5, 13)) {
    const z = between(-4.6, -9.5)
    const size = between(0.7, 1.5)
    const y = bankAt(block, x, z)
    add(
      x,
      crown(place3D(x, y + size * 0.45, z), {
        material: 'decal-bush',
        wide: size * 1.25,
        high: size * 0.8,
        cards: 46,
        card: size * 0.36,
      }),
    )
  }
  for (let x = from + 6; x < to - 4; x += between(13, 30)) {
    const z = between(-4.6, -7.5)
    if (steady(x) && !behindLoop(x, z)) add(x, jar(x, bankAt(block, x, z), z, between(1.1, 2.1)))
  }
  for (let x = from + 4; x < to - 4; x += between(9, 24)) {
    if (behindLoop(x, -12) || byKiln(x)) continue
    const kind = random() < 0.55 ? 'cypress' : 'olive'
    const count = kind === 'cypress' ? Math.ceil(between(1, 4)) : 1
    for (let one = 0; one < count; one++) {
      const [at, z] = [x + one * between(1.8, 2.8), between(-8.5, -16)]
      if (at < to)
        add(at, ...tree(at, bankAt(block, at, z), z, kind, kind === 'cypress' ? between(7, 12) : between(4.5, 6.5)))
    }
  }
  for (let x = from + 48; x < to - 12; x += between(46, 90)) {
    const z = -13.5
    if (!behindLoop(x, z) && !byKiln(x)) add(x, ...dome(x, bankAt(block, x, z) - 0.3, z, between(2.8, 3.8)))
  }
}
/** Villages, kilns and trees on the hills. */
function dressHills(groups: Group[]) {
  for (let x = -260; x < courseEnd + 200; x += between(5, 12)) {
    const z = hillsFront - 8 - random() ** 1.3 * 145
    const y = hillAt(x, z)
    if (behindLoop(x, z) || (z > -75 && overGap(x)) || y < hillAt(x, -120) - 40) continue
    const what = random()
    if (what < 0.5) {
      for (let one = 0; one < 3; one++) {
        const [at, deep] = [x + between(-6, 6), z + between(-4, 4)]
        groups.push({
          x: at,
          meshes: tree(at, hillAt(at, deep), deep, random() < 0.7 ? 'cypress' : 'olive', between(6, 11)),
        })
      }
    } else if (what < 0.86) {
      const count = Math.ceil(between(1, 5))
      for (let one = 0; one < count; one++) {
        const [at, deep] = [x + one * between(5, 7), z + between(-6, 6)]
        // Any lower and only its roof would show over the bank.
        if (deep > -60 && hillAt(at, deep) < hillAt(at, hillsFront) - 3) continue
        groups.push({ x: at, meshes: house(at, hillAt(at, deep), deep, between(0.9, 1.5), between(-0.6, 0.6)) })
      }
    } else groups.push({ x, meshes: dome(x, y - 0.5, z, between(4, 6.5)) })
  }
}
/** A hamlet to fill the view past the end of the first high road. */
function hamlet(groups: Group[]) {
  for (const [x, z, size] of [
    [149, -40, 1.5],
    [156, -46, 1.7],
  ] as const)
    groups.push({ x, meshes: house(x, hillAt(x, z), z, size, (x % 5) * 0.12 - 0.2) })
  for (const x of [144, 153, 161])
    groups.push({ x, meshes: tree(x, hillAt(x, -35), -35, x % 2 ? 'cypress' : 'olive', x % 2 ? 11 : 7) })
}
/** The potters' town, on the far side of the last leap. */
function town(groups: Group[]) {
  const { x: left } = paths.findLast(({ kind }) => kind === 'ridge')!.nodes[0]!.at
  for (let row = 0; row < 4; row++)
    for (let x = left - 38 + row * 5; x < left + 46; x += between(5.2, 8)) {
      const z = -46 - row * 15 + between(-2, 2)
      groups.push({ x, meshes: house(x, hillAt(x, z), z, between(1.1, 1.7), between(-0.4, 0.4)) })
      if (random() < 0.3)
        groups.push({ x, meshes: tree(x + 3, hillAt(x + 3, z + 5), z + 5, 'cypress', between(8, 12)) })
    }
  for (const [aside, z, size] of [
    [-22, -112, 11],
    [8, -118, 14],
    [36, -108, 10],
  ] as const)
    groups.push({ x: left + aside, meshes: dome(left + aside, hillAt(left + aside, z) - 1, z, size) })
}
/** Posts for lamps, stands for bellows, and the great kiln. */
function works(groups: Group[]) {
  for (const { path, s, x } of lamps) {
    if (x < 1) continue
    const { y } = nodeAt(paths[path]!, s).at
    groups.push({
      x,
      meshes: [
        lathe(
          'lime',
          x,
          y,
          -2.4,
          [
            [0, 0.42],
            [0.2, 0.42],
            [0.26, 0.2],
            [1.9, 0.14],
            [2, 0.36],
            [2.14, 0.4],
          ],
          12,
        ),
        jar(x, y + 2.1, -2.4, 0.42, 'jar-milk'),
      ],
    })
  }
  for (const {
    at: { x, y },
  } of bellows)
    groups.push({
      x,
      meshes: [
        lathe(
          'jar-blue',
          x,
          y,
          0,
          [
            [0, 1.35],
            [0.12, 1.4],
            [0.2, 1.3],
          ],
          22,
        ),
      ],
    })
  const x = kiln.at.x + kilnAside
  const { y } = kiln.at
  const size = 7.4
  const shell: Row[] = Array.from({ length: 14 }, (_, index): Row => {
    const turn = (index / 13.6) * (Math.PI / 2)
    return [size * (0.34 + Math.sin(turn) * 1.1), Math.cos(turn) * size]
  })
  const chimney: Row[] = [
    [size * 1.3, size * 0.26],
    [size * 2.1, size * 0.19],
    [size * 2.1, size * 0.27],
    [size * 2.22, size * 0.27],
    [size * 2.22, size * 0.15],
  ]
  const band = (low: number, high: number, wide: number): Row[] => [
    [size * low, size * (wide - 0.05)],
    [size * (low + 0.01), size * wide],
    [size * (high - 0.02), size * (wide - 0.02)],
    [size * high, size * (wide - 0.08)],
  ]
  groups.push({
    x,
    meshes: [
      lathe('lime', x, y, kilnDeep, [[-4, size * 1.05], [size * 0.34, size * 1.03], ...shell.slice(1)], 48, 4),
      lathe('frieze', x, y, kilnDeep, band(0.62, 0.8, 1.02), 48, 9),
      lathe('jar-blue', x, y, kilnDeep, band(0, 0.1, 1.1), 48, 6),
      lathe('pantile', x, y, kilnDeep, chimney, 20, 2),
      ...portal(x, y, kilnDeep + size * 1.04, size * 0.4),
    ],
  })
}
/** The great kiln's mouth: a deep tiled arch that faces the camera. */
function portal(x: number, foot: number, z: number, reach: number): BuiltMesh[] {
  // Up one side, round the top and down the other.
  const line = [
    [-1, 0] as const,
    ...Array.from({ length: 21 }, (_, index) => {
      const turn = Math.PI * (1 - index / 20)
      return [Math.cos(turn), 0.55 + Math.sin(turn)] as const
    }),
    [1, 0] as const,
  ]
  const spot = (column: number, wide: number) => {
    const [across, up] = line[Math.min(Math.max(column, 0), line.length - 1)]!
    return [x + across * wide, foot + up * wide] as const
  }
  const [front, wide] = [z + 1.1, reach * 1.3]
  const face = { x: 0, y: 0, z: 1 }
  const count = line.length - 1
  return [
    sheet('shade', count, 1, (column, row): Point => {
      const [across, up] = spot(column, reach)
      return { at: place3D(across, row > 0 ? up : foot, z + 0.12), u: 0, v: 0, sky: 0.2, normal: face }
    }),
    sheet('frieze', count, 1, (column, row): Point => {
      const [across, up] = spot(column, row > 0 ? wide : reach)
      return { at: place3D(across, up, front), u: column / 3, v: 0.02 + row * 0.48, sky: 0.8, normal: face }
    }),
    sheet('lime', count, 1, (column, row): Point => {
      const [across, up] = spot(column, wide)
      return { at: place3D(across, up, front - row * 2.4), u: column / 6, v: row / 2, sky: 0.8 }
    }),
    sheet('lime', count, 1, (column, row): Point => {
      const [across, up] = spot(column, reach)
      return { at: place3D(across, up, z + row * 1.1), u: column / 6, v: row / 2, sky: 0.4 }
    }),
  ]
}

export function propGroups(): Group[] {
  const groups: Group[] = []
  for (const block of blocks) dress(block, groups)
  dressHills(groups)
  hamlet(groups)
  town(groups)
  works(groups)
  return groups
}
