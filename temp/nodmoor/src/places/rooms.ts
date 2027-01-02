// The bedroom, and the same bedroom inside the doll house, where the colours are wrong.
import { type Block, type Place, type Prop, makeTiles } from '../place.ts'

const wide = 40
/** The floor runs from 16 to 24 across and from 17 to 24 down. */
const inside = (x: number, z: number) => x >= 16 && x < 24 && z >= 17 && z < 24
const tilesOf = (top: string) =>
  makeTiles(wide, (x, z) => (inside(x, z) ? { high: 0, top } : { high: 0, top, gone: true }))
const props = (style: string): Prop[] => [
  { kind: 'wall', style: style + '-window', x: 20, z: 17, out: 2 },
  { kind: 'wall', style: style + '-long', x: 20, z: 24, turn: 180, out: 0 },
  { kind: 'wall', style: style + '-short', x: 16, z: 20.5, turn: 90, out: 3 },
  { kind: 'wall', style: style + '-short', x: 24, z: 20.5, turn: 270, out: 1 },
  { kind: 'bed', style, x: 17.3, z: 19.2 },
  { kind: 'desk', style, x: 22.7, z: 17.7 },
  { kind: 'rug', style, x: 20.2, z: 20.9 },
  { kind: 'chest', style, x: 16.8, z: 22.9 },
  { kind: 'shelf', style, x: 20.9, z: 17.2 },
  { kind: 'stool', style, x: 22.4, z: 18.8, solid: 0.22 },
]
const blocks: Block[] = [
  { x: 17.3, z: 19.1, wide: 1.5, deep: 2.6 },
  { x: 22.7, z: 17.6, wide: 1.8, deep: 0.9 },
  { x: 16.8, z: 22.9, wide: 1.1, deep: 0.8 },
  { x: 20.9, z: 17.1, wide: 1.2, deep: 0.5 },
]

export const room: Place = {
  id: 'room',
  wide,
  tiles: tilesOf('planks'),
  side: 'slab',
  props: [...props('room'), { kind: 'door', style: 'dusk', x: 19.2, z: 17.06, out: 2 }],
  plants: [],
  lamps: [
    { x: 22.95, y: 1.32, z: 17.85, colour: [1, 0.6, 0.26], power: 3.2, reach: 4.4 },
    { x: 17.9, y: 2, z: 17.5, colour: [0.35, 0.55, 1], power: 1.3, reach: 3.6, bare: true },
  ],
  folk: [],
  middle: { x: 20, z: 20.7 },
  spots: [
    { does: 'bed', x: 18.35, z: 19.4 },
    { does: 'out', x: 19.2, z: 17.6 },
  ],
  blocks,
  sun: { colour: [0.5, 0.66, 1], strength: 0.6, from: [-0.5, 0.8, 0.6] },
  air: { colour: '#9db4e8', count: 30 },
}
export const doll: Place = {
  ...room,
  id: 'doll',
  tiles: tilesOf('dollfloor'),
  props: [...props('doll'), { kind: 'door', style: 'sage', x: 19.2, z: 17.06, out: 2 }],
  lamps: [
    { x: 22.95, y: 1.32, z: 17.85, colour: [0.3, 1, 0.75], power: 2.6, reach: 4.8 },
    { x: 17.9, y: 2, z: 17.5, colour: [1, 0.3, 0.5], power: 1.8, reach: 4, bare: true },
  ],
  folk: [{ kind: 'other-oti', x: 21.2, z: 20.2 }],
  spots: [
    { does: 'door', x: 20, z: 23.2, to: 'marsh', at: { x: 20, z: 20.1, face: 0 }, small: true },
    { does: 'find', keep: 'bell', x: 21.2, z: 20.7 },
  ],
  sun: { colour: [0.6, 1, 0.8], strength: 0.4, from: [0.5, 0.8, 0.6] },
  air: { colour: '#b8ffe0', count: 40 },
}
