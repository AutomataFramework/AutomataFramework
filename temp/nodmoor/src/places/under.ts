// Under the Bed: boards as wide as roads, lost things as big as houses, and no light but the one Oti brings.
import { type Place, type Prop, apart, chance, makeTiles, sow, fromLine } from '../place.ts'

const wide = 44
const door = { x: 8, z: 32.8 }
const thimble = { x: 34, z: 9 }
/** A red thread has rolled off its reel. Whoever has a light can follow it. */
export const thread = [
  [8.6, 35.4],
  [12.4, 36.2],
  [16, 33.4],
  [17.4, 28.6],
  [22.6, 26.4],
  [28, 28.2],
  [31.4, 24.6],
  [28.8, 19.6],
  [23.6, 17],
  [23, 12],
  [27.4, 8.4],
  [33, 9.8],
] as const
const tiles = makeTiles(wide, () => ({ high: 0, top: 'boards' }))
const lost: Prop[] = [
  { kind: 'shoe', x: 15, z: 24, turn: 25, solid: 1.7 },
  { kind: 'shoe', x: 38, z: 18.4, turn: 200, solid: 1.7 },
  { kind: 'crayon', style: 'mustard', x: 22, z: 31.4, turn: 12, solid: 0.6 },
  { kind: 'crayon', style: 'teal', x: 34.6, z: 28, turn: 78, solid: 0.6 },
  { kind: 'crayon', style: 'rose', x: 17, z: 12.6, turn: 140, solid: 0.6 },
  { kind: 'marble', style: 'teal', x: 26.4, z: 23, solid: 0.75 },
  { kind: 'marble', style: 'dusk', x: 11.6, z: 29.6, size: 0.8, solid: 0.6 },
  { kind: 'marble', style: 'mustard', x: 32, z: 14.4, size: 1.2, solid: 0.9 },
  { kind: 'button', style: 'dusk', x: 20.6, z: 21.4, solid: 0.6 },
  { kind: 'button', style: 'rose', x: 6, z: 18, turn: 60, solid: 0.6 },
  { kind: 'reel', x: 35.4, z: 7.2, solid: 1 },
  { kind: 'leg', x: 3, z: 6, solid: 1.4 },
  { kind: 'leg', x: 40, z: 38, solid: 1.4 },
  { kind: 'button', style: 'mustard', x: 30, z: 36, turn: 30, solid: 0.6 },
]
const clear = (x: number, z: number) =>
  thread
    .slice(1)
    .every(
      ([bx, bz], index) =>
        fromLine({ x, z }, { x: thread[index]![0], z: thread[index]![1] }, { x: bx, z: bz }, wide) > 0.7,
    )

export const under: Place = {
  id: 'under',
  wide,
  tiles,
  side: 'slab',
  props: [{ kind: 'door', style: 'night', ...door, solid: 0.55 }, { kind: 'thread', x: 0, z: 0 }, ...lost],
  plants: sow({ wide, tiles }, (_, x, z) =>
    clear(x + 0.5, z + 0.5) && lost.every((prop) => apart(prop, { x, z }, wide) > (prop.solid ?? 0) + 0.6)
      ? [{ picture: 'fluff', count: chance(x, z, 500) > 0.8 ? 1 : 0, frames: 4 }]
      : [],
  ),
  lamps: [{ x: 8, y: 1.2, z: 33.8, colour: [0.55, 0.5, 1], power: 1.6, reach: 3.4, bare: true }],
  folk: [
    ...(
      [
        [13, 34],
        [18, 30],
        [24, 28],
        [30, 26],
        [26, 18],
        [21, 14],
        [30, 10],
        [36, 12],
        [10, 22],
        [38, 26],
      ] as const
    ).map(([x, z]) => ({ kind: 'hare' as const, x, z })),
    { kind: 'moth', x: 33.4, z: 8.4 },
  ],
  spots: [
    { does: 'door', x: door.x, z: door.z + 0.5, to: 'landing', at: { x: 26.6, z: 20.4, face: 6 } },
    { does: 'find', keep: 'thimble', ...thimble },
  ],
  blocks: [],
  sun: { colour: [0.4, 0.4, 0.9], strength: 0.05, from: [-0.4, 0.9, 0.4] },
}
