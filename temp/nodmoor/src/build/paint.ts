// The pictures on the ground, 32 pixels to the metre like the figures. A picture is four metres wide and joins up with
// itself. Each is laid down the way a person would: a flat colour, then clumps, then strokes, then a few bright pixels.
import type { TextureSource } from '@automataframework/3d'
import { type Place, chance, lumps, tileAt, waterLine } from '../place.ts'

const pixelsPerMetre = 32
const size = 128
const bytes = (colour: string) => [1, 3, 5].map((from) => parseInt(colour.slice(from, from + 2), 16))

type Canvas = { set(x: number, y: number, colour: string, alpha?: number): void; picture: TextureSource }
function canvas(fill: string): Canvas {
  const picture = { width: size, height: size, wrapS: 10497, wrapT: 10497, bytes: new Uint8Array(size * size * 4) }
  const set = (x: number, y: number, colour: string, alpha = 255) =>
    picture.bytes.set(
      [...bytes(colour), alpha],
      (((y % size) + size) % size) * size * 4 + (((x % size) + size) % size) * 4,
    )
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) set(x, y, fill)
  return { set, picture }
}
/** Clumps with hard edges and a checked border between two colours. */
function clumps({ set }: Canvas, colours: readonly string[], lump: number, seed: number) {
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const thick = lumps(x, y, lump, size, seed) * 0.65 + lumps(x, y, lump / 4, size, seed + 1) * 0.35
      const step = thick * colours.length * 1.5 - colours.length * 0.25 + ((x + y) % 2 ? 0.1 : -0.1)
      set(x, y, colours[Math.min(colours.length - 1, Math.max(0, Math.floor(step)))]!)
    }
}
/** Scattered strokes: each is a list of pixels with a colour. */
function strokes(sheet: Canvas, count: number, seed: number, shape: readonly (readonly [number, number, string])[]) {
  for (let one = 0; one < count; one += 1) {
    const [x, y] = [Math.floor(chance(one, 1, seed) * size), Math.floor(chance(one, 2, seed) * size)]
    const way = chance(one, 3, seed) > 0.5 ? 1 : -1
    for (const [dx, dy, colour] of shape) sheet.set(x + dx * way, y + dy, colour)
  }
}

function moss() {
  const sheet = canvas('#1f4a4c')
  clumps(sheet, ['#1a3a44', '#1f4a4c', '#255854', '#2c665a'], 30, 2)
  strokes(sheet, 260, 5, [
    [0, 0, '#163440'],
    [0, 1, '#163440'],
    [1, 1, '#1a3a44'],
  ])
  strokes(sheet, 190, 6, [
    [0, 0, '#4b9070'],
    [0, 1, '#38795f'],
    [1, 2, '#2c665a'],
  ])
  strokes(sheet, 24, 7, [
    [0, 0, '#a5d88a'],
    [0, 1, '#57a274'],
  ])
  strokes(sheet, 7, 8, [
    [0, 0, '#f4e2a0'],
    [1, 0, '#d8a860'],
    [0, 1, '#d8a860'],
    [1, 1, '#8a6a50'],
  ])
  return sheet.picture
}
function mud() {
  const sheet = canvas('#35333f')
  clumps(sheet, ['#453d46', '#554a4e', '#655855', '#72645c'], 22, 12)
  strokes(sheet, 90, 15, [
    [0, 0, '#3a3440'],
    [1, 0, '#3a3440'],
    [2, 0, '#453d46'],
  ])
  strokes(sheet, 90, 16, [
    [0, 0, '#87776a'],
    [1, 0, '#87776a'],
    [0, 1, '#453d46'],
    [1, 1, '#453d46'],
  ])
  strokes(sheet, 22, 17, [
    [0, 0, '#7d7470'],
    [1, 0, '#928680'],
    [2, 0, '#7d7470'],
    [0, 1, '#6b5f5c'],
    [1, 1, '#7d7470'],
    [2, 1, '#524a4e'],
    [0, 2, '#232335'],
    [1, 2, '#232335'],
    [2, 2, '#232335'],
  ])
  return sheet.picture
}
function bank() {
  const sheet = canvas('#2b2a3a')
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const row = y + Math.floor(lumps(x, 0, 16, size, 3) * 5)
      const layer = ['#262536', '#33313f', '#3b3842', '#2e2c3b'][Math.floor(row / 4) % 4]!
      sheet.set(x, y, layer)
    }
  strokes(sheet, 150, 21, [
    [0, 0, '#4d474e'],
    [1, 0, '#4d474e'],
    [2, 0, '#444049'],
    [0, 1, '#1d1d2c'],
    [1, 1, '#1d1d2c'],
  ])
  strokes(sheet, 50, 22, [
    [0, 0, '#5d6a5c'],
    [0, 1, '#42544e'],
    [0, 2, '#33413f'],
  ])
  return sheet.picture
}
/** Mostly clear, so that what stands above it shows below it. Long soft lines are the wind on it. */
function water(moment: number) {
  const sheet = canvas('#0d2f3c')
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const long = lumps(x * 0.5 + moment * 1.5, y * 2, 16, size, 31)
      const fine = lumps(x + moment * 3, y * 4, 8, size, 33)
      const line = long * 0.6 + fine * 0.4
      if (line > 0.71) sheet.set(x, y, '#5fb8b0', 120)
      else if (line > 0.64) sheet.set(x, y, '#1f5f68', 120)
      else sheet.set(x, y, '#0b2a38', 92)
    }
  return sheet.picture
}
function plank() {
  const sheet = canvas('#5a4048')
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const board = Math.floor(y / 8)
      const grain = lumps(x, y * 3 + board * 20, 16, size, 40 + board)
      const edge = y % 8
      sheet.set(
        x,
        y,
        edge === 7
          ? '#241c2b'
          : edge === 0
            ? '#8a6a5a'
            : grain > 0.6
              ? '#6d4f50'
              : grain < 0.32
                ? '#4a3540'
                : '#5a4048',
      )
    }
  return sheet.picture
}
function iron() {
  const sheet = canvas('#39445e')
  clumps(sheet, ['#2c3650', '#39445e', '#46526c'], 16, 50)
  strokes(sheet, 90, 51, [
    [0, 0, '#6d7b92'],
    [0, 1, '#566480'],
  ])
  strokes(sheet, 60, 52, [
    [0, 0, '#7a4d44'],
    [1, 0, '#5d3f44'],
    [0, 1, '#5d3f44'],
  ])
  return sheet.picture
}

/** Boards, each a number of pixels wide, in any colours from dark to light. */
function boards(colours: Ramp, wide: number, seed: number, nails = true) {
  const sheet = canvas(colours[1])
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const board = Math.floor(y / wide)
      const [row, end] = [y % wide, Math.floor(chance(board, 4, seed) * size)]
      const grain =
        lumps(x, y * 4 + board * 24, 32, size, seed + (board % 8)) * 0.85 + lumps(x, y * 4, 8, size, seed + 9) * 0.15
      const tone = 0.1 * (chance(board, 5, seed) - 0.5) + grain
      const joint = ((x - end + size) % size) % 64
      const edge = row === wide - 1 || joint === 0
      sheet.set(
        x,
        y,
        edge
          ? colours[0]
          : row === 0
            ? colours[3]
            : tone > 0.7
              ? colours[3]
              : tone < 0.22
                ? colours[0]
                : tone < 0.48
                  ? colours[1]
                  : colours[2],
      )
      if (nails && (joint === 3 || joint === 61) && row === Math.floor(wide / 2)) sheet.set(x, y, colours[0])
    }
  return sheet.picture
}
/** Tiles like a game board, two by two metres. */
function checker(colours: Ramp, other: Ramp, tile = 32) {
  const sheet = canvas(colours[1])
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const kind = (Math.floor(x / tile) + Math.floor(y / tile)) % 2 ? colours : other
      const [u, v] = [x % tile, y % tile]
      const worn = lumps(x, y, 16, size, 60) * 0.6 + lumps(x, y, 4, size, 61) * 0.4
      const edge =
        u === 0 || v === 0
          ? tile < 32
            ? 2
            : 3
          : u === tile - 1 || v === tile - 1
            ? 0
            : worn > 0.72
              ? 2
              : worn < 0.2
                ? 0
                : 1
      sheet.set(x, y, kind[edge]!)
    }
  return sheet.picture
}
/** Earth in any four colours, with grit and small cracks. */
function earth(colours: Ramp, seed: number, crack: string, speck: string) {
  const sheet = canvas(colours[1])
  clumps(sheet, colours, 32, seed)
  strokes(sheet, 80, seed + 3, [
    [0, 0, crack],
    [1, 0, crack],
    [2, 1, crack],
    [3, 1, crack],
  ])
  strokes(sheet, 120, seed + 4, [
    [0, 0, colours[3]],
    [1, 0, colours[3]],
    [0, 1, colours[0]],
  ])
  strokes(sheet, 16, seed + 5, [
    [0, 0, speck],
    [1, 0, speck],
    [0, 1, colours[0]],
    [1, 1, colours[0]],
  ])
  return sheet.picture
}
function cloth(colours: Ramp, seed: number) {
  const sheet = canvas(colours[1])
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const fold = lumps(x, y * 0.5, 16, size, seed)
      sheet.set(x, y, colours[x % 8 === 0 && y % 4 < 2 ? (fold > 0.5 ? 1 : 0) : fold > 0.78 ? 3 : fold > 0.4 ? 2 : 1]!)
    }
  return sheet.picture
}
/** Painted boards that stand up, two to a metre. */
function painted(colours: Ramp, seed: number) {
  const sheet = canvas(colours[2])
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const row = x % 16
      const rubbed = lumps(x * 2, y * 0.5, 16, size, seed) > 0.74
      sheet.set(x, y, colours[row === 0 ? 0 : row === 1 || rubbed ? 3 : row > 13 ? 1 : 2]!)
    }
  return sheet.picture
}
/** Squares of cloth sewn together, a quarter of a metre each. */
function patches(used: readonly Ramp[], patch = 8) {
  const sheet = canvas('#e9b04a')
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const kind = used[Math.floor(chance(Math.floor(x / patch), Math.floor(y / patch), 66) * used.length)]!
      const seam = x % patch === 0 || y % patch === 0
      sheet.set(x, y, kind[seam ? 1 : lumps(x, y, 8, size, 67) > 0.55 ? 3 : 2]!)
    }
  return sheet.picture
}
/** Wallpaper with small moons on it, and boards along the foot of the wall. */
function paper(colours: Ramp, moon: string) {
  const sheet = canvas(colours[1])
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const stripe = Math.floor(x / 16) % 2
      const [u, v] = [x % 64, (y + (Math.floor(x / 64) % 2) * 32) % 64]
      const disc = (u - 30) ** 2 + (v - 30) ** 2 < 24 && (u - 33) ** 2 + (v - 28) ** 2 > 16
      sheet.set(x, y, disc ? moon : colours[stripe ? 1 : 2]!)
    }
  return sheet.picture
}

type Ramp = readonly [string, string, string, string]
/** Colours from dark to light. Everything that is painted, sewn or thrown away in the dream wears one of these. */
const styles = {
  rust: ['#4c2032', '#8b3a40', '#b8564a', '#dc8262'],
  teal: ['#123640', '#1f5f66', '#36897f', '#74c2a4'],
  rose: ['#5c3450', '#a8596c', '#d98a88', '#f5c2ac'],
  crimson: ['#2c0c1c', '#6a162c', '#a32a38', '#d9564a'],
  night: ['#121430', '#272b58', '#43498a', '#7d84c4'],
  dusk: ['#232c50', '#3f5488', '#6d86b8', '#a9c0dc'],
  mustard: ['#6a3c28', '#b87a34', '#e0ab4c', '#f8dc8c'],
  linen: ['#6c6078', '#b5a6ac', '#e2d5c8', '#fff8e8'],
  sage: ['#28443e', '#4c7a62', '#7aa67c', '#b8d49c'],
  bone: ['#6d4f60', '#ab8c8c', '#d6c0b0', '#f6ead4'],
  wood: ['#33222e', '#5c3f42', '#85604f', '#b08a68'],
  leather: ['#2a1c28', '#48303a', '#634548', '#8a6658'],
  ghost: ['#1d3a3e', '#2f6660', '#58a08a', '#aeeccb'],
} satisfies Record<string, Ramp>

const tops: Record<string, TextureSource> = {
  moss: moss(),
  mud: mud(),
  planks: boards(['#2c2136', '#574454', '#634d59', '#75606a'], 16, 140),
  dollfloor: checker(['#1f3a40', '#2d5353', '#35605c', '#45746a'], ['#30203c', '#4a2f4a', '#553752', '#6a4662'], 16),
  checker: checker(['#29244e', '#403a70', '#574f8c', '#8178b4'], ['#12102c', '#1c1a40', '#2a2756', '#453f78']),
  rose: earth(['#a86272', '#c07c7e', '#d6968c', '#eab49c'], 150, '#6c3c54', '#f6dcc0'),
  track: earth(['#dcae90', '#ecc4a2', '#f8d8b4', '#ffe8c8'], 155, '#946658', '#f8e4c8'),
  chaff: earth(['#bd8a78', '#d4a488', '#e6bc9a', '#f6d6b0'], 160, '#845650', '#fff0d0'),
  crimson: earth(['#34142e', '#4a1c34', '#62283c', '#7c3a46'], 170, '#26091a', '#c8605a'),
  bonepath: earth(['#a07c80', '#bc9894', '#d2b4a8', '#e6d0c0'], 180, '#6c4a56', '#f2e4d0'),
  boards: boards(['#1c1630', '#332842', '#483a54', '#64526a'], 64, 190, false),
}
export const pictures: Record<string, TextureSource> = {
  bank: bank(),
  plank: plank(),
  iron: iron(),
  slab: boards(['#0e0c20', '#1e1a36', '#2c264a', '#46406a'], 8, 200, false),
  patches: patches([styles.mustard, styles.dusk, styles.linen, styles.rust, styles.sage]),
  dollpatches: patches([styles.crimson, styles.linen, styles.rose, styles.night], 16),
  roompaper: paper(['#1e2444', '#2c3560', '#36416e', '#5a6a9c'], '#c8a868'),
  dollpaper: paper(['#3c1c38', '#5c2c4c', '#6c3858', '#a05c78'], '#8ce0b4'),
  ...Object.fromEntries(
    Object.entries(styles).flatMap(([name, colours], index) => [
      [name + '-wood', boards(colours, 16, 210 + index, false)],
      [name + '-paint', painted(colours, 260 + index)],
      [name + '-cloth', cloth(colours, 230 + index)],
    ]),
  ),
}
export const waves = [0, 1, 2, 3].map(water)

/** One picture of the whole ground of a place, so that no two metres are the same and one kind of ground frays into the next. */
export function groundPicture(place: Place): TextureSource {
  const wide = place.wide * pixelsPerMetre
  const picture = { width: wide, height: wide, wrapS: 10497, wrapT: 10497, bytes: new Uint8Array(wide * wide * 4) }
  const kinds = place.tiles.map(({ top }) => tops[top])
  const ragged = place.side === 'bank' ? 1 : new Set(place.tiles.map(({ top }) => top)).size > 1 ? 1.4 : 0
  // Two by two pixels share one answer, which is a quarter of the work and looks the same.
  const speck = 2
  for (let y = 0; y < wide; y += speck)
    for (let x = 0; x < wide; x += speck) {
      // Each speck asks a tile a little way off, and how far off depends on ragged noise.
      const fray = (seed: number) =>
        ragged &&
        ((lumps(x, y, 16, wide, seed) - 0.5) * 34 +
          (lumps(x, y, 4, wide, seed + 1) - 0.5) * 16 +
          (chance(x, y, seed) - 0.5) * 5) *
          ragged
      const [column, row] = [Math.floor((x + fray(71)) / pixelsPerMetre), Math.floor((y + fray(75)) / pixelsPerMetre)]
      const from =
        kinds[((row + place.wide) % place.wide) * place.wide + ((column + place.wide) % place.wide)] ?? tops.mud!
      for (let line = y; line < y + speck; line += 1) {
        const at = ((line % size) * size + (x % size)) * 4
        picture.bytes.set(from.bytes.subarray(at, at + 4 * speck), (line * wide + x) * 4)
      }
    }
  if (place.side !== 'bank') return picture
  // Where the ground ends it gets a worn, light lip and a dark line.
  for (let y = 0; y < wide; y += 1)
    for (let x = 0; x < wide; x += 1) {
      const [mx, mz] = [x / pixelsPerMetre, y / pixelsPerMetre]
      const here = tileAt(place, mx, mz).high
      if (here <= waterLine) continue
      const reach = 0.1 + lumps(x, y, 8, wide, 78) * 0.12
      if (
        ![
          [reach, 0],
          [-reach, 0],
          [0, reach],
          [0, -reach],
        ].some(([dx, dz]) => tileAt(place, mx + dx!, mz + dz!).high < here)
      )
        continue
      const at = (y * wide + x) * 4
      for (let channel = 0; channel < 3; channel += 1)
        picture.bytes[at + channel] = Math.min(255, picture.bytes[at + channel]! * 1.28 + 10)
    }
  return picture
}
