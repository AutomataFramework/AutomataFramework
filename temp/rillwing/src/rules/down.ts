// Thistledown hangs in strings. Each string draws a good line: under an arch, along a wall, over the water.
import type { Vector3D } from '@automataframework/core'
import { nest3D, place3D } from '../canyon.ts'

type Spot = readonly [along: number, across: number, height: number]
/** Each string runs through its spots, with one piece of down every ten metres or so. */
const strings: readonly { count: number; through: readonly Spot[] }[] = [
  {
    count: 5,
    through: [
      [150, 0, 20],
      [205, 3, 13],
    ],
  },
  {
    count: 5,
    through: [
      [285, -2, 8],
      [335, -6, 3.4],
    ],
  },
  {
    count: 4,
    through: [
      [430, 5, 3],
      [475, 0, 5],
    ],
  },
  {
    count: 5,
    through: [
      [590, 1, 18],
      [640, 0, 27],
    ],
  },
  {
    count: 5,
    through: [
      [715, -20, 22],
      [770, -26, 12],
    ],
  },
  {
    count: 4,
    through: [
      [835, 14, 10],
      [875, 10, 8],
    ],
  },
  {
    count: 5,
    through: [
      [1000, 0, 10],
      [1055, 2, 4],
    ],
  },
  {
    count: 5,
    through: [
      [1110, -2, 6],
      [1165, 1, 5],
    ],
  },
  {
    count: 5,
    through: [
      [1262, 1, 5],
      [1310, 3, 5],
    ],
  },
  {
    count: 4,
    through: [
      [1440, 0, 6],
      [1482, 0, 5],
    ],
  },
  {
    count: 5,
    through: [
      [1575, 0, 8],
      [1632, -2, 16],
    ],
  },
]
export type Down = { at3D: Vector3D; taken: boolean; string: number }
export function hangDown(): Down[] {
  return strings.flatMap(({ count, through: [from, to] }, string) =>
    Array.from({ length: count }, (_, index) => {
      const share = index / (count - 1)
      const [s, d, y] = from!.map((value, axis) => value + (to![axis]! - value) * share) as unknown as Spot
      return { at3D: place3D(s, d, y), taken: false, string }
    }),
  )
}
export const needed = 30
export { nest3D }
