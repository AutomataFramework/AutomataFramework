import type { Vector3D } from '@automataframework/core'
import { spin, turned, turns } from '../build/mesh.ts'
import { type Shape, box, flat, lathe, move, tube } from '../build/shape.ts'
import { at } from '../rules/plan.ts'
import type { Collection } from './parts.ts'

/** The same numbers every time the game starts. */
export function chance(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return ((state >>> 8) & 0xffff) / 0xffff
  }
}

/** A folded leaf that can be seen from both sides. */
function leaf(place: Vector3D, long: number, wide: number, next: () => number, droop: number): Shape {
  const turn = turns(
    spin(at(0, 1, 0), next() * 360),
    spin(at(0, 0, 1), -droop + (next() - 0.5) * 70),
    spin(at(1, 0, 0), (next() - 0.5) * 80),
  )
  const spot = (x: number, y: number, z: number) => {
    const { x: a, y: b, z: c } = turned(at(x, y, z), turn)
    return at(place.x + a, place.y + b, place.z + c)
  }
  const [root, left, right, tip] = [
    spot(0, 0, 0),
    spot(long * 0.45, long * 0.05, wide / 2),
    spot(long * 0.45, long * 0.05, -wide / 2),
    spot(long, 0, 0),
  ]
  const faces = [
    [root, left, tip],
    [root, tip, right],
  ]
  return faces.flatMap((face) => flat(face).concat(flat(face.toReversed())))
}

function foliage(
  set: Collection,
  near: string,
  count: number,
  next: () => number,
  spot: () => Vector3D,
  size: number,
  droop: number,
) {
  for (let index = 0; index < count; index += 1) {
    const long = size * (0.7 + next() * 0.6)
    set.add(next() < 0.32 ? 'leaf-pale' : 'leaf', leaf(spot(), long, long * 0.42, next, droop), near)
  }
}

/** An olive tree in a clay pot. */
export function pottedTree(set: Collection, place: Vector3D, seed: number, tall = 1.9) {
  const next = chance(seed)
  const near = 'tree' + seed
  const pot = lathe(
    [
      [0.2, 0],
      [0.23, 0.04],
      [0.3, 0.36],
      [0.35, 0.4],
      [0.36, 0.47],
      [0.31, 0.48],
      [0.29, 0.42],
    ],
    28,
    35,
  )
  set.add('terracotta', move(pot, place), near)
  set.add(
    'soil',
    move(
      lathe(
        [
          [0.3, 0.42],
          [0, 0.44],
        ],
        20,
      ),
      place,
    ),
    near,
  )
  const crown = at(place.x + (next() - 0.5) * 0.2, place.y + tall, place.z + (next() - 0.5) * 0.2)
  const trunk = (to: Vector3D, thick: number, from = at(place.x, place.y + 0.4, place.z)) =>
    tube(
      [0, 0.3, 0.6, 1].map((share) =>
        at(
          from.x + (to.x - from.x) * share + Math.sin(share * 5 + seed) * 0.05,
          from.y + (to.y - from.y) * share,
          from.z + (to.z - from.z) * share + Math.cos(share * 4 + seed) * 0.05 - 0.05,
        ),
      ),
      thick,
      7,
    )
  set.add('bark', trunk(at(crown.x, crown.y - 0.35, crown.z), 0.045), near)
  for (let branch = 0; branch < 5; branch += 1) {
    const angle = branch * 1.26 + seed
    const end = at(
      crown.x + Math.cos(angle) * 0.42,
      crown.y - 0.05 + (branch % 3) * 0.14,
      crown.z + Math.sin(angle) * 0.42,
    )
    set.add('bark', trunk(end, 0.016, at(crown.x, crown.y - 0.42, crown.z)), near)
  }
  foliage(
    set,
    near,
    420,
    next,
    () => {
      const angle = next() * Math.PI * 2
      const out = Math.sqrt(next()) * 0.68
      const up = (next() - 0.5) * 2
      const wide = Math.sqrt(Math.max(0, 1 - up * up))
      return at(
        crown.x + Math.cos(angle) * out * wide,
        crown.y + 0.08 + up * 0.48,
        crown.z + Math.sin(angle) * out * wide,
      )
    },
    0.125,
    10,
  )
}

/** Ivy that hangs from a wall top. The wall runs from one end to the other, and `out` points into the room. */
export function ivy(set: Collection, from: Vector3D, to: Vector3D, out: Vector3D, drop: number, seed: number) {
  const next = chance(seed)
  const strands = Math.round(Math.hypot(to.x - from.x, to.z - from.z) * 7)
  for (let strand = 0; strand < strands; strand += 1) {
    const share = (strand + next()) / strands
    const long = drop * (0.25 + 0.75 * Math.sin(share * Math.PI * 2.3 + seed) ** 2) * (0.5 + next() * 0.6)
    const sway = (next() - 0.5) * 0.5
    const near = 'ivy' + seed + Math.floor(share * 3)
    foliage(
      set,
      near,
      Math.round(long * 17),
      next,
      () => {
        const down = next() ** 0.8
        const along = share + (sway * down) / 6
        return at(
          from.x + (to.x - from.x) * along + out.x * (0.03 + next() * 0.1),
          from.y - down * long,
          from.z + (to.z - from.z) * along + out.z * (0.03 + next() * 0.1),
        )
      },
      0.145,
      62,
    )
  }
}

/** Low plants in a long stone bed. */
export function bed(set: Collection, west: number, east: number, north: number, south: number, seed: number) {
  const next = chance(seed)
  const near = 'bed' + seed
  const middle = at((west + east) / 2, 0, (north + south) / 2)
  const [wide, deep] = [east - west, south - north]
  for (const [w, d, x, z] of [
    [wide, 0.12, 0, deep / 2],
    [wide, 0.12, 0, -deep / 2],
    [0.12, deep, wide / 2, 0],
    [0.12, deep, -wide / 2, 0],
  ] as const)
    set.add('limestone', move(box(w + 0.12, 0.42, d + 0.02, 0.015), at(middle.x + x, 0.21, middle.z + z)), near)
  set.add('soil', move(box(wide, 0.34, deep), at(middle.x, 0.17, middle.z)), near)
  foliage(
    set,
    near,
    Math.round(wide * deep * 260),
    next,
    () => at(west + 0.1 + next() * (wide - 0.2), 0.34 + next() ** 2 * 0.42, north + 0.1 + next() * (deep - 0.2)),
    0.21,
    -48,
  )
}
