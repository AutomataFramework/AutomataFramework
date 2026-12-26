// Paint at one texel per game pixel, including the extra coast revealed on a wide screen.
export const border = 160
const pathX = (step: number) => 108 - Math.min(step, 21) * 2 + Math.sin(step / 3) * 5 + Math.max(0, step - 21) * 0.55
export const pathLamps = [2, 6, 10, 14, 18, 22].map((step, index) => ({
  x: Math.round(pathX(step)) + (index % 2 ? 11 + step / 2 : -2),
  y: 112 + step * 3,
}))
const extent = 180 + 2 * border
type Brush = (ink: string, x: number, y: number, width?: number, height?: number) => void
const dark = '#14162e',
  ink = '#202043',
  stone = '#514467',
  gold = '#ffbd68',
  light = '#fff1ac'

function sky(box: Brush, random: (count: number) => number) {
  const bands = [
    '#171839',
    '#232656',
    '#31386e',
    '#474786',
    '#645596',
    '#915e9c',
    '#bd6894',
    '#e68187',
    '#ffac86',
  ] as const
  box(bands[0], -border, -border, extent, extent)
  bands.forEach((colour, index) => box(colour, -border, 12 * index - 4, extent, 16))
  for (let i = 0; i < 680; i++) {
    const x = random(extent) - border,
      y = random(232) - border
    if (i % 16 === 0) {
      box('#9398ce', x - 1, y, 3)
      box('#9398ce', x, y - 1, 1, 3)
    }
    box(i % 4 === 0 ? light : '#a0a4de', x, y)
  }
  for (let y = -16; y <= 16; y++) {
    const radius = Math.round(Math.sqrt(16 ** 2 - y * y))
    box(y > 10 ? '#ffc796' : '#ffe2a9', 44 - radius, 43 + y, radius * 2 + 1)
  }
  for (let i = 0; i < 32; i++) {
    const x = random(extent) - border,
      y = random(46) + 37
    const width = 6 + random(35)
    box('#b674a3', x, y, width, 2)
    box('#e790a0', x - 4, y + 2, width + 5)
    box('#ad6fa2', x + 5, y - 2, width / 2, 2)
  }
  for (let x = -border; x < 180 + border; x++) {
    const ridge = 89 + Math.sin(x * 0.044) * 6 + Math.cos(x * 0.13) * 2 + random(2)
    box('#705483', x, ridge, 1, 30)
    box('#454275', x, 97 + Math.sin(x * 0.075) * 4 + random(2), 1, 23)
  }
  for (let i = 0; i < 84; i++) {
    const x = random(extent) - border,
      y = 93 + random(13)
    box('#39345e', x, y, 7, 16)
    box(ink, x - 1, y, 9, 2)
    box('#282850', x + 2, y - 3, 2, 3)
    for (let j = 0; j < 4; j++) box(random(3) ? gold : '#c7666b', x + random(6), y + 3 + random(8))
  }
  box('#313a72', -border, 108, extent, 240)
  box('#69629d', -border, 108, extent, 3)
  for (let i = 0; i < 2200; i++) {
    const x = random(extent) - border,
      y = 108 + random(143)
    box(y < 132 ? '#74659b' : '#424d87', x, y, random(12) + 1)
  }
  for (const x of [-64, 12, 44, 76, 169, 211, 259]) {
    for (let i = 0; i < 65; i++) {
      const d = random(x === 44 ? 85 : 36)
      box(d < 12 ? light : d < 34 ? gold : '#cd7991', x + random(7 + d / 3) - 5 - d / 6, d + 108, random(6) + 1)
    }
  }
  for (const x of [16, 23, 29, 64, 71]) {
    const y = 67 + Math.round(6 * Math.sin(x * 0.4))
    box(ink, x, y, 2)
    box(ink, x + 2, y + 1)
    box(ink, x + 3, y, 2)
  }
}

function tower(box: Brush, random: (count: number) => number, lit: boolean) {
  for (let x = 62; x < 168; x++) {
    const top = 112 + Math.round(Math.abs(x - 115) ** 1.4 / 5) + random(4)
    box(ink, x, top, 1, 70)
    box(stone, x, top, 1, random(14) + 4)
    box('#c7786e', x, top, 1, random(3) + 1)
  }
  for (let i = 0; i < 110; i++) {
    const x = random(84) + 72,
      y = 122 + Math.abs(x - 115) * 0.68 + random(30)
    box(random(2) ? '#383456' : stone, x, y, random(7) + 1, 2)
  }
  for (let y = 0; y < 55; y++) {
    const w = 9 + Math.floor(y / 10)
    const band = y >= 13 && y < 28
    box(dark, 115 - w, 63 + y, w * 2)
    box(band ? '#e3554c' : '#f1c59e', 116 - w, 63 + y, w * 2 - 2)
    box(band ? '#962f50' : '#ac7890', 117, 63 + y, w - 3)
    box(band ? '#632240' : '#755880', 111 + w, 63 + y, 3)
    if (y % 4 === 0) box(band ? '#b63447' : '#d39184', 118 - w + random(7), 63 + y, 4)
  }
  for (const y of [71, 84, 97]) {
    box(ink, 111, y, 5, 7)
    box(gold, 112, y + 1, 2, 4)
    box(stone, 110, y + 6, 7)
  }
  box(ink, 108, 107, 9, 11)
  box('#9f4d53', 109, 108, 6, 10)
  box(gold, 113, 112)
  box(dark, 113, 29, 2, 14)
  box('#f15d4c', 115, 30, 9, 4)
  box('#ff9870', 123, 32, 5, 3)
  for (let i = 0; i < 10; i++) {
    box(ink, 113 - i, 37 + i, 4 + i * 2)
    box('#c84849', 114 - i, 37 + i, i + 2)
  }
  box(dark, 101, 46, 28, 3)
  box('#863846', 104, 49, 22, 11)
  for (let i = 0; i < 4; i++) box(lit ? gold : stone, 105 + i * 5, 49, 4, 10)
  if (lit) {
    box(light, 111, 50, 8, 8)
    box('#fffde1', 113, 51, 4, 6)
  }
  box(dark, 99, 60, 32, 4)
  box('#ce6659', 100, 60, 30)
  box(dark, 99, 55, 32)
  for (let x = 99; x <= 131; x += 4) box(dark, x, 55, 1, 6)
  for (let i = 0; i < 22; i++) {
    const x = pathX(i)
    box(ink, x - 1, 118 + i * 3, 12 + i / 2, 4)
    box('#d6947c', x, 118 + i * 3, 10 + i / 2)
    box('#935c73', x, 119 + i * 3, 10 + i / 2)
  }
}

function trees(box: Brush, random: (count: number) => number) {
  for (let x = -border; x < 180 + border; x++) {
    const y = 182 - Math.min(47, Math.abs(86 - x) * 0.48) + random(6)
    box(dark, x, y, 1, 200)
    box('#332a4c', x, y, 1, random(8))
  }
  for (const x of [-131, -97, -62, -30, -6, 13, 31, 152, 171, 185, 211, 233, 278, 315]) {
    const height = x === 31 || x === 152 ? 42 : 80 + random(74)
    box(dark, x - 2, 158 - height, 4, height)
    for (let y = 0; y < height; y++) {
      const width = Math.floor((y % 19) * 0.46 + y * 0.14)
      box(dark, x - width, 158 - height + y, width * 2 + 1)
      box('#39305a', x - width, 158 - height + y, random(4))
    }
  }
  for (let i = 20; i < 58; i++) {
    const x = pathX(i)
    const width = 10 + Math.floor(i / 2)
    box(ink, x, 118 + i * 3, width, 3)
    box('#574466', x, 118 + i * 3, width)
    box('#382d52', x + 2, 119 + i * 3, width - 4)
  }
  for (let i = 0; i < 430; i++)
    box(i % 4 ? '#54426b' : '#d48b72', random(extent) - border, 185 + random(116), random(3) + 1)
}

export async function paint(id: string, flooded = false) {
  const canvas = new OffscreenCanvas(extent, extent)
  const context = canvas.getContext('2d')!
  let seed = 417
  const random = (count: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * count)
  const box: Brush = (colour, x, y, width = 1, height = 1) => {
    context.fillStyle = colour
    context.fillRect(border + Math.round(x), border + Math.round(y), Math.round(width), Math.round(height))
  }
  if (id === 'sky') sky(box, random)
  else if (id === 'pines') {
    trees(box, random)
    if (flooded) return canvas.convertToBlob()
    for (const { x, y } of pathLamps) {
      box(dark, x - 1, y, 3, 8)
      box('#a05959', x - 1, y, 1, 7)
      box(dark, x - 2, y - 3, 5, 6)
      box(gold, x - 1, y - 2, 3, 4)
      box(light, x, y - 2, 1, 3)
    }
  } else tower(box, random, id === 'beacon')
  return canvas.convertToBlob()
}
