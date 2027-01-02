// Everything the hero runs on that is not the ridge: glazed rings, ribbons that go over a ceiling, and tiled roads on columns.
import type { BuiltMesh } from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
import { type Node, type Path, nodeAt, paths, place3D } from '../course.ts'
import { blockAt, hillAt, hillsFront, topAt } from './ground.ts'
import { type Point, sheet } from './mesh.ts'

type Ribbon = {
  wide: number
  thick: number
  top: string
  under: string
  rim: string
  /** Lifts the ribbon a little where it meets the ground. */
  lift?: number
  shade?: (node: Node) => number
}
const cross = (a: Vector3D, b: Vector3D): Vector3D => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
/** A band that follows a stretch of path, with a top to run on, an underside and two rims. */
function ribbon(path: Path, from: number, to: number, look: Ribbon): BuiltMesh[] {
  const { wide, thick, top, under, rim, lift = 0, shade = () => 0.85 } = look
  const count = Math.max(4, Math.round((to - from) / 0.5))
  const at = (column: number, across: number, down: number): Vector3D => {
    const node = nodeAt(path, from + ((to - from) * column) / count)
    const side = cross(node.way, node.up)
    const rise = lift - down
    return place3D(
      node.at.x + side.x * across + node.up.x * rise,
      node.at.y + side.y * across + node.up.y * rise,
      node.at.z + side.z * across + node.up.z * rise,
    )
  }
  const sky = (column: number) => shade(nodeAt(path, from + ((to - from) * column) / count))
  const long = (column: number) => ((to - from) * column) / count
  const half = wide / 2
  const strip = (
    material: string,
    rows: number,
    place: (column: number, row: number) => Vector3D,
    size: number,
    low = 0,
    high = 1,
  ) =>
    sheet(material, count, rows, (column, row): Point => ({
      at: place(column, row / rows),
      u: long(column) / size,
      v: low + (row / rows) * (high - low),
      sky: sky(column),
    }))
  return [
    strip(top, 2, (column, row) => at(column, half * (1 - row * 2), 0), wide),
    strip(under, 2, (column, row) => at(column, half * (row * 2 - 1), thick), wide),
    strip(rim, 1, (column, row) => at(column, half, thick * (1 - row)), thick * 2, 0.02, 0.5),
    strip(rim, 1, (column, row) => at(column, -half, thick * row), thick * 2, 0.02, 0.5),
    // A raised lip on each edge catches the light, so the band's line reads from far off.
    strip(
      'gilt',
      6,
      (column, row) => at(column, half + Math.sin(row * Math.PI * 2) * 0.13, 0.02 + Math.cos(row * Math.PI * 2) * 0.13),
      1,
    ),
    strip(
      'gilt',
      6,
      (column, row) =>
        at(column, -half + Math.sin(row * Math.PI * 2) * 0.13, 0.02 + Math.cos(row * Math.PI * 2) * 0.13),
      1,
    ),
    strip(
      'gilt',
      6,
      (column, row) => at(column, half + Math.sin(row * Math.PI * 2) * 0.1, thick + Math.cos(row * Math.PI * 2) * 0.1),
      1,
    ),
  ]
}

/** A round post with a foot and a head. */
function post(material: string, x: number, z: number, low: number, high: number, wide: number, around = 14): BuiltMesh {
  const tall = high - low
  const rows = [
    [0, 1.5],
    [0.25, 1.5],
    [0.32, 1.05],
    [0.5, 1],
    [tall - 0.6, 0.86],
    [tall - 0.45, 1.05],
    [tall - 0.3, 1.45],
    [tall, 1.6],
  ] as const
  return sheet(material, around, rows.length - 1, (column, row): Point => {
    const [up, thick] = rows[Math.min(Math.max(row, 0), rows.length - 1)]!
    const angle = (column / around) * Math.PI * 2
    return {
      at: place3D(x + Math.sin(angle) * wide * thick, low + up, z + Math.cos(angle) * wide * thick),
      u: column / around,
      v: up / 6,
      sky: 0.45 + 0.4 * (up / tall),
      normal: { x: Math.sin(angle), y: 0, z: Math.cos(angle) },
    }
  })
}

export function roadMeshes(from: number, to: number): BuiltMesh[] {
  const made: BuiltMesh[] = []
  const inside = (x: number) => x >= from && x < to
  for (const path of paths) {
    for (const loop of path.loops)
      if (inside(loop.x))
        made.push(
          ...ribbon(path, loop.from, loop.to, {
            wide: 2.3,
            thick: 0.95,
            top: 'aqua',
            under: 'flags',
            rim: 'frieze',
            lift: 0.12,
            shade: ({ up }) => 0.6 + up.y * 0.3,
          }),
        )
    for (const twist of path.twists)
      if (inside(twist.x))
        made.push(
          ...ribbon(path, twist.from, twist.to, {
            wide: 3.6,
            thick: 0.6,
            top: 'aqua',
            under: 'flags',
            rim: 'frieze',
            lift: 0.1,
          }),
        )
    if (path.kind !== 'high') continue
    const [start, end] = [path.nodes[0]!.at.x, path.nodes.at(-1)!.at.x]
    if (inside(start))
      made.push(...ribbon(path, 0, path.length, { wide: 5, thick: 0.9, top: 'flags', under: 'lime', rim: 'frieze' }))
    for (let x = start + 2; x < end; x += 7.4) {
      if (!inside(x)) continue
      const node = path.nodes.find(({ at }) => at.x >= x)!
      const block = blockAt(x)
      made.push(post('lime', x, -1.9, block ? topAt(block, x) : hillAt(x, hillsFront) - 10, node.at.y - 0.85, 0.36))
    }
  }
  for (const one of viaducts) if (inside(one.from)) made.push(...arches(one))
  return made
}
const viaducts = [
  { from: 318, count: 8, wide: 15, top: -7, z: -98, thick: 6 },
  { from: 672, count: 9, wide: 12, top: -22, z: -92, thick: 5 },
]
/** A great viaduct behind the first long leap and the double loop, so that open air has something to be measured against. */
function arches({ from, count, wide, top, z, thick }: (typeof viaducts)[number]): BuiltMesh[] {
  const [reach, base, spring] = [wide * 0.36, top - 62, top - wide * 0.36 - 3]
  const line = [
    [-wide / 2, base],
    [-reach, base],
    ...Array.from({ length: 17 }, (_, index) => {
      const turn = Math.PI * (1 - index / 16)
      return [Math.cos(turn) * reach, spring + Math.sin(turn) * reach] as const
    }),
    [reach, base],
    [wide / 2, base],
  ] as const
  const spot = (column: number) => line[Math.min(Math.max(column, 0), line.length - 1)]!
  const made: BuiltMesh[] = []
  for (let arch = 0; arch < count; arch++) {
    const middle = from + arch * wide
    made.push(
      sheet('ashlar', line.length - 1, 1, (column, row): Point => {
        const [across, low] = spot(column)
        const y = row > 0 ? top : low
        return {
          at: place3D(middle + across, y, z),
          u: across / 12,
          v: y / 12,
          sky: 0.85,
          normal: { x: 0, y: 0, z: 1 },
        }
      }),
      // A raised ring of stones round each opening.
      sheet('flags', 16, 1, (column, row): Point => {
        const turn = Math.PI * (1 - column / 16)
        const wideAt = reach + row * 0.9
        return {
          at: place3D(middle + Math.cos(turn) * wideAt, spring + Math.sin(turn) * wideAt, z + 0.25),
          u: column / 5,
          v: 0.02 + row * 0.3,
          sky: 0.95,
          normal: { x: 0, y: 0, z: 1 },
        }
      }),
      sheet('ashlar', line.length - 1, 1, (column, row): Point => {
        const [across, low] = spot(column)
        return { at: place3D(middle + across, low, z - thick * (1 - row)), u: low / 9, v: row / 2, sky: 0.35 }
      }),
      sheet('jar-blue', 1, 1, (column, row): Point => ({
        at: place3D(middle + (column - 0.5) * wide, top - 0.2 + row * 1.6, z + 0.5),
        u: column,
        v: 0.3 + row * 0.4,
        sky: 0.9,
      })),
      sheet('pantile', 1, 1, (column, row): Point => ({
        at: place3D(middle + (column - 0.5) * wide, top + 1.4 + row * 0.8, z + 0.9 - row * thick),
        u: (column * wide) / 6,
        v: row * 0.8,
        sky: 1,
      })),
    )
  }
  return made
}
