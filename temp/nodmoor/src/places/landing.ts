// The Landing: a tiled floor with nothing round it, four doors, and a bowl.
import { type Place, chance, makeTiles } from '../place.ts'

const wide = 40
const [cx, cz] = [20, 20]
const tiles = makeTiles(wide, (x, z) => {
  const [dx, dz] = [x + 0.5 - cx, z + 0.5 - cz]
  const far = Math.sqrt(dx * dx + dz * dz)
  const jut = Math.abs(dx) < 1.6 || Math.abs(dz) < 1.6 ? 9.2 : 7.4
  // A few tiles have come loose and float a little way off.
  const loose = far > jut + 1 && far < 13 && chance(x, z, 200) > 0.93
  if (loose) return { high: -0.5 - chance(x, z, 201) * 2, top: 'checker' }
  if (far >= jut) return { high: 0, top: 'checker', gone: true }
  return { high: far < 2.6 ? 0.25 : 0, top: 'checker' }
})

export const landing: Place = {
  id: 'landing',
  wide,
  tiles,
  side: 'slab',
  props: [
    { kind: 'door', style: 'teal', x: 13.4, z: 19.2, turn: 0, solid: 0.55 },
    { kind: 'door', style: 'rose', x: 17, z: 14.6, solid: 0.55 },
    { kind: 'door', style: 'crimson', x: 23, z: 14.6, solid: 0.55 },
    { kind: 'door', style: 'night', x: 26.6, z: 19.2, solid: 0.55 },
    { kind: 'bowl', x: 20, z: 20, high: 0.25, solid: 0.6 },
    ...[
      [15.4, 24.6],
      [24.6, 24.6],
      [20, 13.2],
    ].map(([x, z]) => ({ kind: 'candle', x: x!, z: z!, solid: 0.25 })),
  ],
  plants: [],
  lamps: [
    { x: 20, y: 2.8, z: 22.2, colour: [0.8, 0.72, 1], power: 1.1, reach: 5, bare: true },
    { x: 15.4, y: 1.5, z: 24.6, colour: [1, 0.62, 0.3], power: 2.6, reach: 5 },
    { x: 24.6, y: 1.5, z: 24.6, colour: [1, 0.62, 0.3], power: 2.6, reach: 5 },
    { x: 20, y: 1.5, z: 13.2, colour: [1, 0.62, 0.3], power: 2.6, reach: 5 },
    { x: 13.4, y: 1.2, z: 20, colour: [0.2, 0.9, 0.85], power: 1.6, reach: 3, bare: true },
    { x: 17, y: 1.2, z: 15.4, colour: [1, 0.55, 0.62], power: 1.6, reach: 3, bare: true },
    { x: 23, y: 1.2, z: 15.4, colour: [1, 0.2, 0.22], power: 1.8, reach: 3, bare: true },
    { x: 26.6, y: 1.2, z: 20, colour: [0.45, 0.4, 1], power: 1.8, reach: 3, bare: true },
  ],
  folk: [],
  spots: [
    { does: 'door', x: 13.4, z: 19.7, to: 'marsh', at: { x: 6.4, z: 31, face: 0 } },
    { does: 'door', x: 17, z: 15.1, to: 'washing', at: { x: 22, z: 24, face: 0 } },
    { does: 'door', x: 23, z: 15.1, to: 'orchard', at: { x: 22, z: 37.6, face: 4 } },
    { does: 'door', x: 26.6, z: 19.7, to: 'under', at: { x: 8, z: 34, face: 4 } },
    { does: 'bowl', x: 20, z: 21 },
  ],
  blocks: [],
  sun: { colour: [0.62, 0.5, 1], strength: 0.5, from: [-0.4, 0.9, 0.5] },
  air: { colour: '#c9b6ff', count: 90 },
  mist: '#5a4a9c',
}
