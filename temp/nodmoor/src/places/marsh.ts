// The Lamp Marsh: banks of moss in still black water, and street lamps that grew instead of trees.
import {
  type Lamp,
  type Place,
  type Plant,
  type Prop,
  chance,
  fromLine,
  lumps,
  makeTiles,
  tileAt,
  apart,
} from '../place.ts'

const wide = 40
/** Islands as [x, z, radius]. */
const islands = [
  [7, 31, 4.6],
  [16, 35, 3.2],
  [27, 33, 4.4],
  [35, 26, 3.8],
  [33, 14, 4.2],
  [25, 5, 4.4],
  [12, 6, 4.8],
  [5, 16, 3.8],
  [20, 19, 2.6],
] as const
/** Banks to walk along, each from one spot to the next. Two of them leave by one side and come back by the other. */
const banks = [
  [7, 31, 16, 35, 1.3],
  [16, 35, 27, 33, 1.2],
  [27, 33, 35, 26, 1.4],
  [35, 26, 33, 14, 1.1],
  [33, 14, 25, 5, 1.4],
  [25, 5, 12, 6, 1.2],
  [12, 6, 5, 16, 1.2],
  [5, 16, 7, 31, 1.1],
  [12, 6, 7, -9, 1.2],
  [35, 26, 47, 31, 1.2],
] as const
const islet = { x: 20, z: 19 }

/** Below 0 is ground. The number grows with the distance from it. */
function shore(x: number, z: number) {
  const spot = { x: x + 0.5, z: z + 0.5 }
  const rough = (lumps(x, z, 4, wide, 3) - 0.5) * 2.4 + (lumps(x, z, 2, wide, 9) - 0.5) * 0.9
  let near = 99
  for (const [ix, iz, size] of islands) near = Math.min(near, apart(spot, { x: ix, z: iz }, wide) - size)
  for (const [ax, az, bx, bz, size] of banks)
    near = Math.min(near, fromLine(spot, { x: ax, z: az }, { x: bx, z: bz }, wide) - size)
  return near + rough
}
const tiles = makeTiles(wide, (x, z) => {
  const near = shore(x, z)
  const lonely = apart({ x: x + 0.5, z: z + 0.5 }, islet, wide) < 7
  if (near < 0) {
    // Feet have worn a path along the banks.
    const worn = Math.min(
      ...banks.map(([ax, az, bx, bz]) =>
        fromLine({ x: x + 0.5, z: z + 0.5 }, { x: ax, z: az }, { x: bx, z: bz }, wide),
      ),
    )
    const high = near < -1.4 && worn > 1.5 && !lonely && lumps(x, z, 5, wide, 21) > 0.42 ? 0.5 : 0
    return { high, top: worn < 0.75 || near > -0.5 ? 'mud' : 'moss' }
  }
  return { high: -0.55, top: 'water', water: near < 1.3 && !lonely ? 'shallow' : 'deep' }
})
// A block that stands alone looks like a crate.
for (let round = 0; round < 3; round += 1)
  for (const [index, tile] of tiles.entries()) {
    const [x, z] = [index % wide, Math.floor(index / wide)]
    const beside = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].filter(([dx, dz]) => tileAt({ wide, tiles }, x + dx!, z + dz!).high > 0)
    if (tile.high > 0 && beside.length < 2) tiles[index] = { ...tile, high: 0 }
  }

const place = { wide, tiles }
const lampProps: Prop[] = (
  [
    [9.4, 28.6, 20, 1.1],
    [3.6, 33.6, 200, 0.9],
    [15.2, 36.6, 160, 1],
    [24.4, 31, 60, 1.25],
    [30, 35.2, 280, 0.85],
    [37.4, 27.4, 150, 1.1],
    [33.2, 23.8, 250, 0.9],
    [35.4, 12.8, 10, 1.2],
    [30.6, 15.8, 190, 0.9],
    [27.6, 3.6, 330, 1],
    [22, 6.8, 120, 1.15],
    [9, 8.6, 30, 1],
    [14.6, 3.8, 240, 1.25],
    [3, 14, 80, 1.1],
    [6.8, 18.6, 300, 0.9],
  ] as const
).map(([x, z, turn, size]) => ({ kind: 'lamp', x, z, turn, size, solid: 0.35, high: tileAt(place, x, z).high }))

/** Where the bulb of a lamp hangs. */
const bulbOf = ({ x, z, turn = 0, size = 1, high = 0 }: Prop) => {
  const round = (turn * Math.PI) / 180
  return { x: x + Math.cos(round) * 1.12 * size, y: high + 2.62 * size, z: z - Math.sin(round) * 1.12 * size }
}
const lamps: Lamp[] = lampProps.map((prop) => ({
  ...bulbOf(prop),
  colour: [1, 0.56, 0.2],
  power: 8.5,
  reach: 6.2 * (prop.size ?? 1),
}))

const plants: Plant[] = []
for (let z = 0; z < wide; z += 1)
  for (let x = 0; x < wide; x += 1) {
    const here = tileAt(place, x, z)
    const near = shore(x, z)
    const thick = lumps(x, z, 5, wide, 14)
    const put = (picture: string, count: number, frames: number, high: number, sways: boolean, seed: number) => {
      for (let one = 0; one < count; one += 1)
        plants.push({
          picture,
          frame: Math.floor(chance(x * 9 + one, z, seed) * frames),
          x: x + chance(x, z * 9 + one, seed + 1),
          z: z + chance(x * 5 + one, z * 3, seed + 2),
          high,
          flip: chance(x + one, z, seed + 3) > 0.5,
          sways,
        })
    }
    if (here.water) {
      if (near < 1.5 && thick > 0.52) put('reed', 3, 4, -0.62, true, 40)
      else if (near < 3.4 && thick < 0.44 && chance(x, z, 50) > 0.45) put('lily', 1, 3, -0.29, false, 55)
    } else if (here.top === 'moss') {
      if (chance(x, z, 60) > 0.35) put('tuft', 1 + Math.floor(chance(x, z, 61) * 2), 4, here.high, true, 62)
    } else if (near > -0.8 && thick > 0.5) put('reed', 1, 4, here.high - 0.06, true, 70)
    else if (chance(x, z, 75) > 0.72) put('pebble', 1, 4, here.high, false, 76)
  }

export const marsh: Place = {
  id: 'marsh',
  wide,
  tiles,
  side: 'bank',
  props: [
    ...lampProps,
    { kind: 'door', style: 'rust', x: 6.2, z: 29.6, solid: 0.55, high: tileAt(place, 6.2, 29.6).high },
    { kind: 'house', x: 20, z: 18.2 },
  ],
  plants: plants.filter((plant) => lampProps.every((prop) => apart(plant, prop, wide) > 0.45)),
  lamps,
  folk: [
    ...(
      [
        [11, 33],
        [18, 34.6],
        [26, 33.6],
        [28.4, 31.4],
        [34, 25],
        [32.6, 13],
        [25, 5.6],
        [12, 6],
        [10.4, 5],
        [5, 15.4],
      ] as const
    ).map(([x, z]) => ({ kind: 'lampling' as const, x, z })),
    { kind: 'heron' as const, x: 12.8, z: 27.2 },
  ],
  spots: [
    { does: 'door', x: 6.2, z: 30.1, to: 'landing', at: { x: 14.2, z: 20.4, face: 2 } },
    { does: 'find', keep: 'lamp', x: 25.2, z: 3.4 },
    { does: 'door', x: 20, z: 19.6, to: 'doll', at: { x: 20, z: 22.4, face: 4 }, small: true },
  ],
  blocks: [{ x: 20, z: 18.2, wide: 2.3, deep: 1.9 }],
  sun: { colour: [0.5, 0.82, 1], strength: 0.5, from: [-0.5, 0.9, 0.42] },
  air: { colour: '#ffffff', count: 70 },
  mist: '#3f7f8c',
}
