// Pictures of small things: what the detective carries, the clues, and the furniture that stands in front of people.
import { type Paint, colour, picture } from './canvas.ts'
import { Canvas } from './paint.ts'

const edge = '#241a35'
const icon = (paint: (canvas: Canvas) => void) => () => {
  const canvas = new Canvas(24, 24)
  paint(canvas)
  return canvas.outline(edge).png()
}
const paper = (canvas: Canvas) => canvas.box([5, 3, 14, 18], '#fff3d6').box([5, 19, 14, 2], '#e0c896')
const lines = (canvas: Canvas, hex: string) => {
  for (const [y, long] of [
    [7, 10],
    [10, 8],
    [13, 10],
    [16, 5],
  ] as const)
    canvas.box([7, y, long, 1], hex)
}

const icons = {
  'item-coins': icon((c) =>
    c
      .disc(9, 15, 6, 6, '#e09a34')
      .disc(9, 14, 6, 6, '#ffc45c')
      .disc(15, 9, 6, 6, '#e09a34')
      .disc(15, 8, 6, 6, '#ffd77e')
      .box([14, 5, 2, 7], '#e09a34'),
  ),
  'item-lens': icon((c) =>
    c
      .box([14, 13, 4, 4], '#8a5a2c')
      .box([16, 15, 5, 6], '#8a5a2c')
      .disc(10, 9, 7, 7, '#ffd27a')
      .disc(10, 9, 5, 5, '#a8dcec')
      .box([7, 6, 3, 2], '#ffffff'),
  ),
  'item-lantern': icon((c) =>
    c
      .box([9, 2, 6, 1], '#c8bed8')
      .box([8, 3, 1, 4], '#c8bed8')
      .box([15, 3, 1, 4], '#c8bed8')
      .box([7, 6, 10, 3], '#5b5273')
      .box([8, 9, 8, 9], '#ffd27a')
      .box([10, 11, 4, 6], '#fff3c4')
      .box([6, 18, 12, 3], '#5b5273'),
  ),
  'item-bun': icon((c) =>
    c
      .disc(12, 13, 9, 7, '#b0682e')
      .disc(12, 12, 8.5, 6, '#e2a05a')
      .box([7, 9, 3, 2], '#fff3dc')
      .box([12, 8, 3, 2], '#fff3dc')
      .box([16, 11, 2, 2], '#fff3dc'),
  ),
  'item-hook': icon((c) =>
    c
      .disc(12, 14, 7, 7, '#d8a040')
      .disc(12, 13, 4, 4, [0, 0, 0, 0])
      .box([5, 5, 7, 9], [0, 0, 0, 0])
      .box([15, 3, 3, 11], '#ffc45c')
      .disc(16, 4, 3, 3, '#ffd77e'),
  ),
  'item-bottle': icon((c) =>
    c
      .box([10, 2, 4, 3], '#b08a64')
      .box([10, 5, 4, 4], '#4fa078')
      .box([7, 9, 10, 12], '#3f8a66')
      .box([9, 11, 2, 7], '#a6e4c4'),
  ),
  'item-chime': icon((c) =>
    c
      .box([11, 1, 2, 4], '#c8bed8')
      .disc(12, 11, 6, 7, '#e0a03a')
      .box([4, 14, 17, 4], '#ffc45c')
      .box([8, 7, 2, 7], '#fff0b8')
      .disc(12, 20, 2, 2, '#b06f24'),
  ),
  'clue-ladder': icon((c) => {
    c.box([6, 2, 3, 20], '#b08a64').box([15, 2, 3, 20], '#b08a64')
    for (const y of [5, 10, 15]) c.box([8, y, 8, 2], '#d8b48a')
  }),
  'clue-oil': icon((c) =>
    c
      .disc(12, 15, 7, 6, '#4a3a6a')
      .box([9, 7, 7, 6], '#4a3a6a', (x, y) => Math.abs(x - 12) < y - 5)
      .box([11, 3, 2, 6], '#4a3a6a')
      .box([8, 14, 2, 3], '#c9b8ff'),
  ),
  'clue-boots': icon((c) =>
    c
      .box([4, 4, 6, 14], '#8a5a3c')
      .box([4, 15, 9, 5], '#8a5a3c')
      .box([13, 6, 5, 12], '#7a4c30')
      .box([13, 16, 8, 4], '#7a4c30')
      .box([3, 20, 19, 2], '#6ab0d8'),
  ),
  'clue-log': icon((c) => {
    c.box([4, 3, 16, 18], '#2f5a9a').box([7, 3, 12, 17], '#fff3d6')
    lines(c, '#2f5a9a')
  }),
  'clue-bill': icon((c) => {
    paper(c)
    lines(c, '#7a6a5a')
    c.disc(15, 17, 3, 3, '#d8604e')
  }),
  'icon-tower': icon((c) =>
    c
      .box([8, 7, 8, 15], '#b8acc4')
      .box([5, 1, 14, 7], '#7f7bb8', (x, y) => Math.abs(x - 11.5) < y)
      .disc(12, 12, 3, 3, '#fff3d6'),
  ),
  'icon-shop': icon((c) =>
    c
      .box([4, 10, 16, 11], '#e6c896')
      .box([3, 4, 18, 6], (x) => colour((x >> 1) % 2 ? '#fff3dc' : '#d8604e'))
      .box([10, 14, 5, 7], '#8a5638'),
  ),
}

/** A street lamp, unlit and then lit in two flickers. */
function lampSheet() {
  const strip = new Canvas(48 * 3, 48)
  for (const at of [0, 1, 2]) {
    const lamp = new Canvas(48, 48)
    lamp
      .box([23, 18, 3, 27], '#4a4266')
      .box([23, 18, 1, 27], '#7d7196')
      .box([20, 43, 9, 4], '#4a4266')
      .box([21, 24, 7, 2], '#7d7196')
    lamp.box([19, 6, 11, 12], '#4a4266').box([20, 7, 9, 10], at ? (at === 1 ? '#ffd27a' : '#ffc45c') : '#3a4468')
    if (at) lamp.box([22, 9 + (at - 1), 5, 7 - (at - 1)], '#fff3c4')
    lamp.box([17, 4, 15, 2], '#4a4266').box([21, 1, 7, 3], '#4a4266')
    strip.stamp(lamp.outline('#1c1430'), at * 48, 0)
  }
  return strip.png()
}

function tree() {
  const canvas = new Canvas(48, 48)
  canvas.box([21, 30, 6, 16], '#5a3c34').box([21, 30, 2, 16], '#7c5644')
  for (const [x, y, size, hex] of [
    [24, 18, 16, '#2f5a4c'],
    [16, 22, 10, '#35664f'],
    [32, 23, 10, '#2b5246'],
    [22, 13, 11, '#427a5c'],
    [18, 9, 5, '#58946c'],
  ] as const)
    canvas.disc(x, y, size, size * 0.86, hex)
  return canvas.outline('#1c1430').png()
}

function ferry() {
  const canvas = new Canvas(112, 112)
  canvas.box([4, 62, 104, 34], '#8a4a3c', (x, y) => Math.abs(x - 56) < 52 - Math.max(0, y - 74) * 1.1)
  canvas.box([4, 62, 104, 5], '#f0dcc0').box([8, 74, 96, 2], '#ffd27a')
  canvas.box([22, 40, 60, 23], '#e8d8c0').box([18, 36, 68, 5], '#4f7a9a')
  for (const x of [28, 42, 56, 70]) canvas.box([x, 46, 9, 9], edge).box([x + 1, 47, 7, 7], '#ffd27a')
  canvas.box([60, 12, 14, 25], '#c4503c').box([60, 16, 14, 4], '#f0dcc0').box([59, 11, 16, 3], edge)
  canvas.box([92, 24, 2, 38], '#6b4a3a').disc(93, 24, 3, 3, '#ffd27a')
  return canvas.outline('#1c1430').png()
}

const soft = (size: number, share: (far: number) => number) => () =>
  picture(size, size, (x, y): Paint => {
    const far = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
    return colour('#ffffff', Math.max(0, share(far)))
  })

export const things: Readonly<Record<string, () => Uint8Array>> = {
  ...icons,
  'lamp-sheet': lampSheet,
  'tree-picture': tree,
  'ferry-picture': ferry,
  glow: soft(64, (far) => (1 - far) ** 2 * 0.9),
  mote: soft(8, (far) => (far < 0.95 ? 1 : 0)),
}
