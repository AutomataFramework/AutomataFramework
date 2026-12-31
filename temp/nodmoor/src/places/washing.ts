// The Washing Plain: dusty pink earth, and lines of sheets as far as the eye goes. The sheets are walls.
import { type Block, type Place, type Prop, apart, chance, fromLine, lumps, makeTiles, sow } from '../place.ts'

const wide = 44
const middle = { x: 22, z: 22 }
/** The ground is worn from the door to where the lost sheet lies, and out to the big basket. */
const track = [
  [22, 24.4],
  [26.4, 21],
  [26.6, 9.4],
  [31, 8],
  [36.7, 6.4],
] as const
const worn = (x: number, z: number) =>
  Math.min(
    ...track
      .slice(1)
      .map(([bx, bz], index) =>
        fromLine({ x, z }, { x: track[index]![0], z: track[index]![1] }, { x: bx, z: bz }, wide),
      ),
  )
const tiles = makeTiles(wide, (x, z) => ({
  high: 0,
  top: worn(x + 0.5, z + 0.5) < 1.1 ? 'track' : lumps(x, z, 11, wide, 301) > 0.56 ? 'chaff' : 'rose',
}))
/** Lines as [x, z, how many sheets, one sheet that is missing]. Each line runs from left to right. */
const lines = [
  [4, 4, 5, 2],
  [18, 3, 6, 4],
  [33, 5, 4, 1],
  [10, 10, 6, 3],
  [28, 11, 6, 0],
  [2, 16, 6, 4],
  [30, 17.5, 5, 2],
  [14, 17, 4, 1],
  [6, 27, 5, 1],
  [27, 26, 6, 3],
  [18, 31, 5, 2],
  [34, 32, 5, 0],
  [3, 33, 5, 3],
  [12, 38, 6, 5],
  [28, 38.5, 6, 2],
] as const
/** A sheet is this wide. */
const cloth = 1.9
const blocks: Block[] = []
const props: Prop[] = [
  { kind: 'door', style: 'rose', x: 22, z: 22.6, solid: 0.55 },
  { kind: 'basket', x: 8.6, z: 22, solid: 1.9 },
  { kind: 'basket', x: 38, z: 23.6, size: 0.7, solid: 1.35 },
]
for (const [x, z, count, missing] of lines) {
  for (let post = 0; post <= count; post += count) {
    props.push({ kind: 'post', x: x + post * cloth, z, solid: 0.14 })
  }
  props.push({ kind: 'rope', x, z, size: count * cloth })
  for (let one = 0; one < count; one += 1) {
    if (one === missing) continue
    const at = x + (one + 0.5) * cloth
    props.push({ kind: 'sheet', x: at, z, style: String(Math.floor(chance(Math.round(at), Math.round(z), 310) * 5)) })
    blocks.push({ x: at, z, wide: cloth, deep: 0.16 })
  }
}

export const washing: Place = {
  id: 'washing',
  wide,
  tiles,
  side: 'slab',
  props,
  plants: sow({ wide, tiles }, (tile, x, z) =>
    apart({ x, z }, middle, wide) < 2 || worn(x + 0.5, z + 0.5) < 1.5 || lumps(x, z, 5.5, wide, 330) < 0.4
      ? []
      : tile.top === 'chaff'
        ? [{ picture: 'straw', count: 1 + Math.floor(chance(x, z, 320) * 2.4), frames: 4, sways: true }]
        : chance(x, z, 321) > 0.95
          ? [{ picture: 'pebble', count: 1, frames: 4 }]
          : [],
  ),
  lamps: [
    ...track.map(([x, z]) => ({ x, y: 1.6, z, colour: [1, 0.72, 0.36] as const, power: 0.7, reach: 6, bare: true })),
    { x: 36.6, y: 1.2, z: 6.4, colour: [0.7, 0.8, 1], power: 0.8, reach: 3 },
  ],
  folk: [
    { kind: 'peg', x: 14, z: 13 },
    { kind: 'peg', x: 31, z: 14.4 },
    { kind: 'peg', x: 35, z: 8 },
    { kind: 'peg', x: 9, z: 30 },
    { kind: 'peg', x: 30, z: 29 },
    { kind: 'peg', x: 20, z: 35.6 },
    { kind: 'peg', x: 20, z: 7 },
  ],
  spots: [
    { does: 'door', x: 22, z: 23.1, to: 'landing', at: { x: 17, z: 15.8, face: 0 } },
    { does: 'find', keep: 'sheet', x: 36.7, z: 5.8 },
  ],
  blocks,
  sun: { colour: [1, 0.84, 0.58], strength: 3.1, from: [-0.6, 0.5, 0.62] },
  air: { colour: '#fff0dc', count: 60 },
  clouds: true,
  mist: '#d8a49c',
  glows: false,
  own: 0.25,
}
