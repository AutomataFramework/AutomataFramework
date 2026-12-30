// The buildings of Quillbrook, each a roof over a lit front wall.
import { type Paint, colour, speck } from './canvas.ts'
import { Canvas, mottled } from './paint.ts'

const edge = '#241a35'
const glass = (lit: boolean) => (lit ? ['#ffd27a', '#ffb347', '#fff0b8'] : ['#4a5a86', '#39456b', '#7b8dbd'])

/** Rows of rounded tiles, darker towards the eaves. */
function roof(
  canvas: Canvas,
  box: readonly [number, number, number, number],
  shades: readonly [string, string, string],
) {
  const [left, top, width, height] = box
  const [light, middle, dark] = shades.map((hex) => colour(hex)) as [Paint, Paint, Paint]
  canvas.box(box, (x, y) => {
    const row = Math.floor((y - top) / 6)
    const across = (x - left + (row % 2) * 4) % 8
    const down = (y - top) % 6
    if (down === 5 || (across === 0 && down > 1)) return dark
    return down === 0 || speck(Math.floor((x - left + (row % 2) * 4) / 8), row, 3) > 0.78 ? light : middle
  })
  canvas.box([left, top, width, 2], light)
  canvas.box([left, top + height - 2, width, 2], edge)
}

function wall(
  canvas: Canvas,
  box: readonly [number, number, number, number],
  shades: readonly string[],
  timber?: string,
) {
  const [left, top, width, height] = box
  canvas.box(box, mottled(shades, 5, width))
  canvas.box([left, top, width, 3], colour('#1a1230', 0.45))
  if (timber) {
    for (let x = left; x <= left + width - 3; x += (width - 3) / Math.round(width / 26))
      canvas.box([x, top, 3, height], timber)
    canvas.box([left, top + height - 3, width, 3], timber)
  } else canvas.box([left, top + height - 4, width, 4], colour('#1a1230', 0.3))
}

function window(canvas: Canvas, x: number, y: number, lit: boolean, width = 12, height = 13) {
  const [main, low, shine] = glass(lit)
  canvas.box([x - 1, y - 1, width + 2, height + 2], edge)
  canvas.box([x, y, width, height], main!)
  canvas.box([x, y + height - 4, width, 4], low!)
  canvas.box([x + 1, y + 1, 3, 3], shine!)
  canvas.box([x + Math.floor(width / 2), y, 1, height], edge)
  canvas.box([x, y + 5, width, 1], edge)
  canvas.box([x - 2, y + height + 1, width + 4, 2], '#8a6a4a')
}

function door(canvas: Canvas, x: number, bottom: number, shade: string, width = 16, height = 23) {
  canvas.box([x - 2, bottom - height - 2, width + 4, height + 2], edge)
  canvas.box(
    [x, bottom - height, width, height],
    (px) => ((px - x) % 4 === 0 ? colour('#2a1a20') : colour(shade)) as Paint,
  )
  canvas.box([x + width - 4, bottom - 11, 2, 2], '#ffd27a')
  canvas.box([x - 3, bottom - 1, width + 6, 3], '#8d86a0')
}

function chimney(canvas: Canvas, x: number, y: number) {
  canvas.box([x, y, 10, 16], edge)
  canvas.box([x + 1, y + 1, 8, 14], mottled(['#7a4b4b', '#8f5a52'], 3, 4))
  canvas.box([x - 1, y, 12, 3], '#5a3a44')
}

/** A hanging sign with a small picture of the trade. */
function sign(canvas: Canvas, x: number, y: number, paint: (canvas: Canvas) => void) {
  canvas.box([x, y, 18, 15], edge)
  canvas.box([x + 1, y + 1, 16, 13], '#c99a5e')
  const face = new Canvas(14, 11)
  paint(face)
  canvas.stamp(face, x + 2, y + 2)
}

function hall() {
  const canvas = new Canvas(144, 96)
  roof(canvas, [0, 8, 144, 46], ['#7f7bb8', '#5f5c9c', '#45427a'])
  wall(canvas, [4, 54, 136, 42], ['#d9c7b4', '#cdb9a6', '#e3d3c0'])
  canvas.box([44, 20, 56, 34], '#cdb9a6', (x, y) => Math.abs(x - 72) < (y - 18) * 0.85)
  canvas.disc(72, 42, 7, 7, edge).disc(72, 42, 5, 5, '#ffd27a')
  for (const x of [14, 36, 96, 118]) window(canvas, x, 66, x !== 36)
  for (const x of [54, 86]) canvas.box([x, 58, 4, 38], '#f0e4d2')
  door(canvas, 63, 95, '#7b4b8a', 18, 27)
  return canvas
}

function tower() {
  const canvas = new Canvas(96, 128)
  // A pointed roof, the belfry with its empty hook, the stopped clock and the door.
  canvas.box(
    [14, 0, 68, 34],
    (x, y) => colour(((x + y * 2) >> 2) % 3 ? '#5f5c9c' : '#7f7bb8'),
    (x, y) => Math.abs(x - 48) <= y,
  )
  canvas.box([10, 34, 76, 94], mottled(['#a99cb5', '#9a8da8', '#b8acc4', '#8c7f9b'], 6, 9))
  for (let row = 0; row < 12; row += 1)
    for (let x = 10 + (row % 2) * 7; x < 86; x += 14) canvas.box([x, 34 + row * 8, 1, 8], colour('#4a3d62', 0.4))
  for (let y = 41; y < 128; y += 8) canvas.box([10, y, 76, 1], colour('#4a3d62', 0.4))
  canvas.box([6, 32, 84, 4], '#6d6286')
  canvas.box([32, 38, 32, 24], edge)
  canvas.box([34, 40, 28, 22], '#2b2145')
  canvas.box([47, 40, 2, 7], '#8d86a0').box([44, 46, 8, 2], '#8d86a0')
  canvas.disc(48, 80, 16, 16, edge).disc(48, 80, 14, 14, '#f3e3bd').disc(48, 80, 11, 11, '#fff3d6')
  for (const [x, y] of [
    [0, -12],
    [12, 0],
    [0, 12],
    [-12, 0],
  ])
    canvas.box([47 + x!, 79 + y!, 2, 2], edge)
  canvas.box([47, 70, 2, 11], edge).box([47, 80, 2, 9], edge)
  canvas.box([6, 122, 84, 6], '#7d7196')
  door(canvas, 40, 127, '#6b4636', 16, 24)
  return canvas
}

function shop(name: 'bakery' | 'clockmaker' | 'inn') {
  const wide = name === 'clockmaker' ? 112 : 128
  const canvas = new Canvas(wide, 96)
  const looks = {
    bakery: { roof: ['#e08a5a', '#c46a48', '#98493a'], wall: ['#f0d6a8', '#e6c896'], timber: '#8a5638' },
    clockmaker: { roof: ['#5fa08c', '#43806f', '#2f6156'], wall: ['#cbb7a0', '#bfa98f'], timber: '#5a4038' },
    inn: { roof: ['#b7627a', '#98495f', '#733548'], wall: ['#e2c7b0', '#d6b89e'], timber: '#6b4032' },
  } as const
  const look = looks[name]
  chimney(canvas, wide - 26, 0)
  roof(canvas, [0, 10, wide, 44], look.roof)
  wall(canvas, [4, 54, wide - 8, 42], look.wall, look.timber)
  const middle = wide / 2 - 8
  door(canvas, name === 'bakery' ? 56 : middle, 95, look.timber)
  for (const x of name === 'clockmaker' ? [16, 82] : [14, 32, 84, 102]) window(canvas, x, 66, x !== 32)
  if (name === 'bakery') {
    canvas.box([78, 60, 44, 6], (x) => colour(((x - 78) >> 2) % 2 ? '#f6ead2' : '#d8604e'))
    sign(canvas, 36, 50, (face) => face.disc(7, 6, 5, 3, '#a9642e').disc(6, 5, 3, 1.5, '#e2a05a'))
  }
  if (name === 'clockmaker')
    sign(canvas, 66, 50, (face) => face.disc(7, 5, 4.6, 4.6, '#fff3d6').box([7, 2, 1, 4], edge).box([7, 5, 3, 1], edge))
  if (name === 'inn')
    sign(canvas, 76, 50, (face) =>
      face.box([4, 2, 6, 8], '#f6d68a').box([4, 1, 6, 2], '#ffffff').box([10, 4, 2, 4], '#f6d68a'),
    )
  return canvas
}

function shed(name: 'warehouse' | 'boathouse') {
  const wide = name === 'warehouse' ? 128 : 144
  const high = name === 'warehouse' ? 96 : 112
  const canvas = new Canvas(wide, high)
  roof(
    canvas,
    [0, 4, wide, high - 48],
    name === 'warehouse' ? ['#8b8398', '#6d667d', '#514b63'] : ['#6f8f9e', '#537383', '#3c5766'],
  )
  const top = high - 44
  canvas.box([4, top, wide - 8, 44], (x, y) => {
    const plank = Math.floor((x - 4) / 6)
    if ((x - 4) % 6 === 0) return colour('#33253a')
    return colour(speck(plank, Math.floor(y / 11), 5) > 0.5 ? '#8a6650' : '#7a5846')
  })
  canvas.box([4, top, wide - 8, 3], colour('#1a1230', 0.5))
  if (name === 'warehouse') {
    for (const x of [16, 74]) {
      canvas.box([x, top + 12, 38, 32], edge).box([x + 2, top + 14, 34, 30], '#5e4136')
      canvas.box([x + 2, top + 14, 34, 30], '#9c7458', (px, py) => Math.abs(px - x - 2 - (py - top - 14) * 1.13) < 2)
    }
    return canvas
  }
  // The tall doors of the boathouse, one of them left ajar.
  canvas
    .box([50, top + 6, 44, 38], edge)
    .box([52, top + 8, 20, 36], '#4d6b78')
    .box([84, top + 8, 8, 36], '#4d6b78')
  canvas.box([72, top + 8, 12, 36], '#140e22')
  canvas.box([54, top + 24, 16, 2], edge)
  for (const x of [16, 112]) window(canvas, x, top + 14, false, 14, 12)
  canvas.box([22, top - 8, 26, 4], '#c9a06a').box([18, top - 6, 34, 2], '#8a6a4a')
  return canvas
}

function cart() {
  const canvas = new Canvas(64, 40)
  canvas.box([4, 18, 56, 14], edge).box([5, 19, 54, 12], '#a06a3e').box([5, 24, 54, 1], '#6b4426')
  for (const [x, hue] of [
    [10, '#d8604e'],
    [20, '#8fe0a8'],
    [30, '#ffd27a'],
    [40, '#8fb4ff'],
    [50, '#e6a0d0'],
  ] as const)
    canvas.disc(x, 18, 4, 3, hue)
  canvas.box([2, 2, 60, 10], (x) => colour(((x - 2) >> 3) % 2 ? '#f6ead2' : '#4f9a92'))
  canvas.box([2, 11, 60, 2], edge).box([4, 12, 2, 8], '#6b4426').box([58, 12, 2, 8], '#6b4426')
  for (const x of [14, 50]) canvas.disc(x, 33, 6, 6, edge).disc(x, 33, 4, 4, '#8a6a4a').disc(x, 33, 1.5, 1.5, edge)
  return canvas
}

export const buildings: Readonly<Record<string, () => Canvas>> = {
  hall,
  tower,
  bakery: () => shop('bakery'),
  clockmaker: () => shop('clockmaker'),
  inn: () => shop('inn'),
  warehouse: () => shed('warehouse'),
  boathouse: () => shed('boathouse'),
  cart,
}
