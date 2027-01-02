// The Eye Orchard: bone trees in red earth. The fruit watches, and so do the keepers.
import { type Place, type Prop, apart, chance, lumps, makeTiles, sow } from '../place.ts'

const wide = 44
const tiles = makeTiles(wide, (x, z) => {
  const lane = Math.abs(((x + 0.5 + (lumps(x, z, 11, wide, 400) - 0.5) * 3) % 11) - 5.5) < 1.5
  return { high: 0, top: lane ? 'bonepath' : 'crimson' }
})
const door = { x: 22, z: 36.6 }
const stilts = { x: 22, z: 6.8 }
const trees: Prop[] = []
for (let row = 0; row < 6; row += 1)
  for (let column = 0; column < 8; column += 1) {
    const x = column * 5.5 + 2.75 + (chance(column, row, 410) - 0.5) * 1.6
    const z = row * 7.3 + 2 + (chance(column, row, 411) - 0.5) * 2
    if (apart({ x, z }, door, wide) < 3 || apart({ x, z }, stilts, wide) < 2.6) continue
    trees.push({
      kind: 'tree',
      x,
      z,
      turn: chance(column, row, 412) * 360,
      size: 0.85 + chance(column, row, 413) * 0.4,
      solid: 0.4,
      style: String(Math.floor(chance(column, row, 414) * 2)),
    })
  }

export const orchard: Place = {
  id: 'orchard',
  wide,
  tiles,
  side: 'slab',
  props: [
    { kind: 'door', style: 'crimson', ...door, solid: 0.55 },
    { kind: 'tree', x: 22, z: 5.4, size: 1.7, turn: 40, solid: 0.7, style: '0' },
    ...trees,
  ],
  plants: sow({ wide, tiles }, (tile, x, z) =>
    tile.top === 'crimson'
      ? [
          { picture: 'rust', count: Math.floor(chance(x, z, 420) * 2.6), frames: 4, sways: true },
          { picture: 'pebble', count: chance(x, z, 421) > 0.94 ? 1 : 0, frames: 4 },
        ]
      : [],
  ),
  lamps: [
    { x: 22, y: 1.3, z: 37.4, colour: [1, 0.74, 0.56], power: 1.8, reach: 4 },
    { x: 22, y: 1.6, z: 8, colour: [1, 0.86, 0.6], power: 2.6, reach: 5 },
    ...trees
      .filter((_, index) => index % 3 === 0)
      .map(({ x, z }) => ({ x, y: 2.4, z: z + 0.8, colour: [1, 0.8, 0.62] as const, power: 2, reach: 4.4 })),
  ],
  folk: [
    { kind: 'watcher', x: 16, z: 28 },
    { kind: 'watcher', x: 28, z: 25 },
    { kind: 'watcher', x: 22, z: 18.6 },
    { kind: 'watcher', x: 10, z: 14 },
    { kind: 'watcher', x: 34, z: 13 },
    { kind: 'watcher', x: 38, z: 32 },
    { kind: 'watcher', x: 4, z: 34 },
    { kind: 'watcher', x: 24, z: 11.6 },
  ],
  spots: [
    { does: 'door', x: door.x, z: door.z + 0.5, to: 'landing', at: { x: 23, z: 15.8, face: 0 } },
    { does: 'find', keep: 'stilts', x: stilts.x, z: stilts.z },
  ],
  blocks: [],
  sun: { colour: [0.86, 0.6, 0.74], strength: 0.7, from: [0.55, 0.8, 0.45] },
  air: { colour: '#ffb3a0', count: 40 },
  mist: '#8c2c3c',
  glows: false,
  own: 2.1,
}
