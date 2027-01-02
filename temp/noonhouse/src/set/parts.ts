// Pieces of building used in more than one room.
import type { Vector3D } from '@automataframework/core'
import type { BuiltMesh } from '@automataframework/3d'
import { built, facing, spin } from '../build/mesh.ts'
import { type Shape, band, box, lathe, move, ring, slab, tube } from '../build/shape.ts'
import { at, doorHeight } from '../rules/plan.ts'

/** Gathers shapes by finish and by neighbourhood, so each mesh takes its light from close by. */
export function collection(first: number) {
  const groups = new Map<string, { material: string; shape: Shape }>()
  return {
    add(material: string, shape: Shape, near = '') {
      const key = material + near
      const group = groups.get(key) ?? { material, shape: [] }
      groups.set(key, group)
      for (const vertex of shape) group.shape.push(vertex)
    },
    meshes: (): BuiltMesh[] =>
      [...groups.values()].map(({ material, shape }, index) => built(material, first + index, shape, middle(shape))),
  }
}
export type Collection = ReturnType<typeof collection>

function middle(shape: Shape): Vector3D {
  const low = at(Infinity, Infinity, Infinity)
  const high = at(-Infinity, -Infinity, -Infinity)
  for (const { point } of shape)
    for (const axis of ['x', 'y', 'z'] as const) {
      low[axis] = Math.min(low[axis], point[axis])
      high[axis] = Math.max(high[axis], point[axis])
    }
  return at((low.x + high.x) / 2, (low.y + high.y) / 2, (low.z + high.z) / 2)
}

type Outline = readonly (readonly [number, number])[]
/** The upper half of a circle, from right to left. */
const arc = (radius: number, centre: number, steps = 20): Outline =>
  Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps) * Math.PI
    return [Math.cos(angle) * radius, centre + Math.sin(angle) * radius] as const
  })

/** Fills the corners over a round arch up to a flat top. */
function spandrel(radius: number, springing: number, top: number, depth: number) {
  const inner = arc(radius, springing)
  return band(
    inner,
    inner.map(([x]) => [x, top] as const),
    depth,
  )
}

/** A raised moulding round an arch, with a keystone. It lies in the x and y plane and faces both ways. */
export function archivolt(radius: number, springing: number, wide: number, depth: number): Shape {
  const shape = [
    ...band(arc(radius, springing), arc(radius + wide * 0.62, springing), depth),
    ...band(arc(radius + wide * 0.62, springing), arc(radius + wide, springing), depth * 1.35),
  ]
  for (const side of [-1, 1])
    shape.push(
      ...move(box(wide * 0.82, springing, depth, 0.012), at(side * (radius + wide * 0.45), springing / 2, 0)),
      ...move(box(wide * 1.25, 0.09, depth * 1.6, 0.015), at(side * (radius + wide * 0.5), springing, 0)),
      ...move(box(wide * 1.2, 0.2, depth * 1.45, 0.015), at(side * (radius + wide * 0.45), 0.1, 0)),
    )
  shape.push(...move(box(wide * 0.8, wide * 1.5, depth * 1.9, 0.02), at(0, springing + radius + wide * 0.55, 0)))
  return shape
}

/** The part of a shape that starts at a height, such as an arch without its legs. */
export const above = (shape: Shape, y: number) =>
  shape.filter((_, index) => [0, 1, 2].every((corner) => shape[index - (index % 3) + corner]!.point.y > y))

/** The stone dressing of one doorway through a thick wall that runs along x. */
export function doorway(set: Collection, x: number, north: number, south: number) {
  const middleZ = (north + south) / 2
  const near = 'door' + north
  const radius = 0.8
  const springing = doorHeight - radius - 0.02
  set.add('limestone', move(spandrel(radius, springing, doorHeight + 0.01, south - north), at(x, 0, middleZ)), near)
  for (const z of [north, south]) set.add('limestone', move(archivolt(radius, springing, 0.24, 0.1), at(x, 0, z)), near)
  set.add('marble', move(box(1.6, 0.03, south - north + 0.3, 0.01), at(x, 0.005, middleZ)), near)
}

/** The same dressing for a niche, on one side only. `out` is the way it faces along x. */
export function nicheWay(set: Collection, x: number, z: number, out: number) {
  const near = 'niche' + x
  const radius = 0.75
  const springing = 2.3 - radius - 0.02
  const turn = facing(90)
  set.add('limestone', move(spandrel(radius, springing, 2.31, 0.2), at(x - out * 0.1, 0, z), turn), near)
  set.add('limestone', move(archivolt(radius, springing, 0.2, 0.1), at(x, 0, z), turn), near)
}

/** A column with a base, a swelling shaft and a capital. */
export function column(height: number, radius: number): Shape {
  const r = radius
  const top = height
  return [
    ...move(box(r * 2.9, r * 0.7, r * 2.9, 0.015), at(0, r * 0.35, 0)),
    ...lathe(
      [
        [r * 1.38, r * 0.7],
        [r * 1.42, r * 0.85],
        [r * 1.36, r * 1.05],
        [r * 1.12, r * 1.15],
        [r * 1.1, r * 1.3],
        [r * 1.22, r * 1.42],
        [r * 1.16, r * 1.6],
        [r, r * 1.75],
        [r * 1.02, top * 0.4],
        [r * 0.88, top - r * 2.4],
        [r * 1.02, top - r * 2.3],
        [r * 1.02, top - r * 2.1],
        [r * 0.9, top - r * 2.0],
        [r * 0.95, top - r * 1.5],
        [r * 1.35, top - r * 0.75],
        [r * 1.42, top - r * 0.6],
      ],
      20,
      50,
    ),
    ...move(box(r * 3, r * 0.6, r * 3, 0.015), at(0, top - r * 0.3, 0)),
  ]
}

/** A straight moulding from one place to another, built from boxes of [height above the line, high, deep]. */
export function moulding(from: Vector3D, to: Vector3D, steps: readonly (readonly [number, number, number])[]): Shape {
  const x = to.x - from.x
  const z = to.z - from.z
  const long = Math.hypot(x, z)
  const turn = facing((-Math.atan2(z, x) * 180) / Math.PI)
  return steps.flatMap(([up, high, deep]) =>
    move(box(long, high, deep * 2, 0.008), at((from.x + to.x) / 2, from.y + up, (from.z + to.z) / 2), turn),
  )
}
export const plinth = [
  [0.09, 0.18, 0.05],
  [0.2, 0.05, 0.035],
] as const
export const cornice = [
  [-0.05, 0.1, 0.22],
  [-0.14, 0.08, 0.15],
  [-0.22, 0.09, 0.09],
  [-0.3, 0.05, 0.05],
] as const

/** A painted band along the foot of a wall with a rail on top. */
export function dado(set: Collection, from: Vector3D, to: Vector3D, near: string) {
  set.add('dado', moulding(from, to, [[0.5, 0.92, 0.012]]), near)
  set.add('limestone', moulding(from, to, plinth), near)
  set.add(
    'limestone',
    moulding(from, to, [
      [0.98, 0.05, 0.04],
      [0.945, 0.025, 0.024],
    ]),
    near,
  )
  set.add('gilt', moulding(from, to, [[0.9, 0.008, 0.016]]), near)
}

/** A round chart of the sky in brass on dark enamel: two hoops, hour marks, and one figure of linked stars. */
export function medallion(set: Collection, place: Vector3D, turn: number, radius: number, figure: number) {
  const put = (material: string, shape: Shape) =>
    set.add(material, move(shape, place, facing(turn)), 'chart' + figure + place.x)
  const toWall = spin(at(1, 0, 0), 90)
  put(
    'night',
    move(
      lathe(
        [
          [radius, 0],
          [radius, 0.02],
          [0, 0.021],
        ],
        48,
      ),
      at(0, 0, 0),
      toWall,
    ),
  )
  put('gilt', move(ring(radius, 0.026, 56, 8), at(0, 0, 0.02)))
  put('gilt', move(ring(radius * 0.8, 0.007, 56, 6), at(0, 0, 0.024)))
  for (let hour = 0; hour < 24; hour += 1) {
    const long = hour % 6 ? 0.05 : 0.1
    const mark = box(0.012, radius * long, 0.012)
    put('gilt', move(move(mark, at(0, radius * 0.9, 0.024)), at(0, 0, 0), spin(at(0, 0, 1), hour * 15)))
  }
  const stars = Array.from({ length: 6 }, (_, index) => {
    const angle = index * 1.9 + figure * 1.3
    const out = radius * (0.2 + (((index * 7 + figure * 3) % 5) / 5) * 0.5)
    return at(Math.cos(angle) * out, Math.sin(angle) * out, 0.026)
  }).toSorted((a, b) => a.x - b.x)
  put('gilt', tube(stars, 0.0045, 5))
  for (const [index, star] of stars.entries()) {
    const size = radius * (index % 2 ? 0.075 : 0.12)
    const outline = Array.from({ length: 8 }, (_, corner) => {
      const angle = (corner * Math.PI) / 4
      const long = corner % 2 ? size * 0.32 : size
      return [Math.cos(angle) * long, Math.sin(angle) * long] as const
    })
    put('star', move(slab(outline, 0.014), star))
  }
}
