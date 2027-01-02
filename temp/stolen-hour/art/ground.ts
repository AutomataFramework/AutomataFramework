// The two halves of the town, painted from the plan in src/town.ts.
import { area, blocks, cell, pier, quayRow, world } from '../src/town.ts'
import { buildings } from './buildings.ts'
import { type Paint, blend, colour, noise, speck } from './canvas.ts'
import { Canvas, mottled } from './paint.ts'

const half = area.columns * cell
const quay = quayRow * cell
const stones = ['#7c7296', '#867b9f', '#726889', '#8f84a8', '#7a7093'].map((hex) => colour(hex))
const seam = colour('#5a5074')

/** Rounded cobbles in staggered rows. */
function cobble(x: number, y: number): Paint {
  const row = Math.floor(y / 8)
  const from = x + (row % 2) * 5 + Math.floor(speck(row, 4) * 6)
  const across = from % 10
  const down = y % 8
  if (down === 0 || across === 0) return seam
  const corner = (across === 1 || across === 9) && (down === 1 || down === 7)
  const shade = stones[Math.floor(speck(Math.floor(from / 10), row, 2) * stones.length)]!
  if (corner) return blend(shade, seam, 0.6)
  return down === 1 ? blend(shade, colour('#ffffff'), 0.1) : shade
}

const grass = mottled(['#3f6b58', '#47775f', '#386050', '#528468'], 7, 11)
const slab = (x: number, y: number) =>
  y % 16 === 0 || (x + (Math.floor(y / 16) % 2) * 12) % 24 === 0
    ? colour('#6a6386')
    : colour(speck(x >> 2, y >> 2) > 0.8 ? '#a39ab8' : '#978eae')
const plank = (x: number, y: number) =>
  y % 6 === 0
    ? colour('#4a3340')
    : colour(speck(Math.floor(x / 24), Math.floor(y / 6), 8) > 0.5 ? '#97704f' : '#8a6448')
export const sea = mottled(['#27507a', '#2b5884', '#2f608c', '#234a72'], 9, 21)

function base(x: number, y: number): Paint {
  if (x < half) {
    // Grass at the edges of the market, with a ragged line.
    const ragged = noise(x / 9, y / 9, 5) * 26
    if (x < 14 + ragged * 0.5 || y > world.height - 60 + ragged || y < 40 + ragged * 0.3) return grass(x, y)
    if (Math.hypot(x - 256, (y - 284) * 1.1) < 62) return slab(x, y)
    return cobble(x, y)
  }
  if (y >= quay) return sea(x, y)
  if (y >= quay - 14) return slab(x, y)
  if (y < 40 + noise(x / 9, y / 9, 5) * 8 || x > world.width - 14) return grass(x, y)
  return cobble(x, y)
}

const brick = (x: number, y: number) =>
  y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 6) % 12 === 0
    ? colour('#5c4a5e')
    : colour(speck(x >> 3, y >> 3, 6) > 0.6 ? '#a5838a' : '#957680')

function wall(canvas: Canvas) {
  // The old town wall between the market and the docks, with its gate.
  const left = 31 * cell
  for (const [top, bottom] of [
    [0, 15 * cell - 6],
    [17 * cell, world.height],
  ] as const) {
    canvas.box([left, top, 32, bottom - top], brick)
    canvas.box([left - 1, top, 1, bottom - top], '#241a35').box([left + 32, top, 1, bottom - top], '#241a35')
    canvas.box([left + 4, top, 24, bottom - top], colour('#c3a2a6', 0.35))
  }
  canvas.box([left - 4, 15 * cell - 12, 40, 12], '#241a35').box([left - 3, 15 * cell - 11, 38, 8], '#b79299')
  canvas.box([left - 3, 17 * cell, 38, 8], '#b79299')
}

function quayside(canvas: Canvas) {
  canvas.box([half + 32 - 16, quay, half, 12], (x, y) => colour((x + y) % 16 === 0 ? '#4c4363' : '#6d6486'))
  canvas.box([half + 16, quay + 12, half, 4], colour('#ffffff', 0.18))
  const [left, wide, long] = [pier.column * cell, pier.columns * cell, pier.rows * cell]
  canvas.box([left - 2, quay - 6, wide + 4, long + 10], colour('#0c1838', 0.5))
  canvas.box([left, quay - 8, wide, long + 8], plank)
  for (let down = 0; down < long; down += 40)
    for (const x of [left - 3, left + wide - 3])
      canvas.box([x, quay + down, 6, 12], '#33253a').box([x + 1, quay + down, 4, 3], '#b08a64')
  for (const x of [560, 620, 800, 860, 930, 990])
    canvas.box([x, quay - 10, 6, 9], '#33253a').box([x + 1, quay - 10, 4, 3], '#8d86a0')
}

function crates(canvas: Canvas, x: number, y: number) {
  for (const [left, top] of [
    [0, 8],
    [16, 10],
    [32, 7],
    [9, -6],
    [25, -5],
  ] as const) {
    canvas.box([x + left, y + top, 17, 17], '#33253a').box([x + left + 1, y + top + 1, 15, 15], '#a87a50')
    canvas.box([x + left + 1, y + top + 1, 15, 15], '#7c5638', (px, py) => {
      const across = px - x - left - 1
      const down = py - y - top - 1
      return across === down || across + down === 14 || across % 14 === 0 || down % 14 === 0
    })
  }
}

function fountain(canvas: Canvas, x: number, y: number) {
  canvas.disc(x, y + 6, 33, 23, colour('#1a1230', 0.4))
  canvas
    .disc(x, y, 32, 22, '#33283f')
    .disc(x, y - 1, 31, 21, '#b5abc6')
    .disc(x, y, 26, 16, '#5b5273')
    .disc(x, y + 1, 25, 15, '#3f86a8')
  canvas.disc(x, y - 4, 8, 5, '#5b5273').disc(x, y - 6, 7, 4, '#c8bed8')
  canvas
    .box([x - 3, y - 22, 7, 17], '#5b5273')
    .box([x - 2, y - 22, 4, 16], '#c8bed8')
    .disc(x, y - 22, 9, 4, '#5b5273')
    .disc(x, y - 23, 8, 3, '#7ec8dc')
}

export function townCanvas() {
  const canvas = new Canvas(world.width, world.height, base)
  wall(canvas)
  quayside(canvas)
  for (const { kind, column, row, columns, rows } of blocks) {
    const [x, y, width, height] = [column * cell, row * cell, columns * cell, rows * cell]
    const make = buildings[kind]
    if (make) {
      const picture = make()
      canvas.disc(x + width / 2, y + height, width / 2 + 3, 7, colour('#1a1230', 0.35))
      canvas.stamp(picture, x + (width - picture.width) / 2, y + height - picture.height)
    }
    if (kind === 'crates') crates(canvas, x, y + 4)
    if (kind === 'fountain') fountain(canvas, x + width / 2, y + height / 2)
    if (kind === 'barrel') {
      canvas
        .disc(x + 8, y + 7, 7, 9, '#33253a')
        .disc(x + 8, y + 7, 6, 8, '#96683f')
        .disc(x + 8, y + 1, 5, 2.4, '#5a3c28')
      canvas.box([x + 2, y + 5, 12, 1], '#c8bed8').box([x + 2, y + 11, 12, 1], '#c8bed8')
    }
    if (kind === 'board') {
      canvas.box([x + 4, y + 4, 2, 13], '#33253a').box([x + 26, y + 4, 2, 13], '#33253a')
      canvas.box([x, y - 8, 32, 18], '#33253a').box([x + 1, y - 7, 30, 16], '#8a6448')
      canvas
        .box([x + 4, y - 5, 9, 11], '#fff3d6')
        .box([x + 15, y - 4, 7, 8], '#f3d9a0')
        .box([x + 24, y - 5, 5, 9], '#e8e0f0')
    }
  }
  return canvas
}

/** One half of the town as a picture of its own. */
export function side(town: Canvas, at: 0 | 1) {
  const part = new Canvas(half, world.height, (x, y) => town.at(x + at * half, y))
  return part.png()
}

/** The same plan drawn small on old paper, for the map. */
export function paperMap(town: Canvas) {
  const paper = mottled(['#ead9b0', '#e4d1a5', '#eedfb9'], 16, 31)
  const canvas = new Canvas(world.width / 4, world.height / 4, (x, y) => {
    const [px, py] = [x * 4 + 2, y * 4 + 2]
    if (
      px > half + 8 &&
      py > quay &&
      !(px >= pier.column * cell && px < (pier.column + pier.columns) * cell && py < quay + pier.rows * cell)
    )
      return colour((x + y * 2) % 9 === 0 ? '#7fa6b0' : '#9dbdc0')
    return paper(x, y)
  })
  canvas.box([124, 0, 8, 58], '#a5838a').box([124, 68, 8, 76], '#a5838a')
  for (const { kind, column, row, columns, rows } of blocks) {
    const box = [column * 4, row * 4, columns * 4, rows * 4] as const
    if (kind === 'tree') canvas.disc(box[0] + 2, box[1] + 1, 3, 3, '#7d9c6e')
    else
      canvas
        .box(box, '#6b5240')
        .box([box[0] + 1, box[1] + 1, box[2] - 2, box[3] - 2], (x, y) =>
          blend(town.at(x * 4 + 2, y * 4 + 2), colour('#ead9b0'), 0.35),
        )
  }
  return canvas.png()
}
