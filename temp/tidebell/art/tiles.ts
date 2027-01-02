// A sheet of rock for each mood: every way a tile's sides can be open, in a few looks.
import { looks, ledgeTile, tileCount } from './rock.ts'
import { type Paint, blend, clear, colour, noise, picture, speck } from './canvas.ts'

type Stone = { deep: string; rock: string; light: string; top: string; topLight: string; edge: string }
const stones: Record<string, Stone> = {
  dawn: { deep: '#5a3f5c', rock: '#7b5068', light: '#a56f77', top: '#f2b27a', topLight: '#ffe0a8', edge: '#3a2944' },
  noon: { deep: '#2f5d62', rock: '#3f7a75', light: '#5da08c', top: '#f4d58a', topLight: '#fff2c4', edge: '#1d3d48' },
  cave: { deep: '#232a4d', rock: '#323b69', light: '#4a5a90', top: '#4fb6a6', topLight: '#a8f0d0', edge: '#141832' },
  dusk: { deep: '#5b2f55', rock: '#80405f', light: '#b05b6c', top: '#ff9f7a', topLight: '#ffd0a0', edge: '#351b3c' },
  storm: { deep: '#2c3947', rock: '#40525f', light: '#5f7680', top: '#7fa08c', topLight: '#bcd6b0', edge: '#18222e' },
  night: { deep: '#1f2348', rock: '#2f3566', light: '#4b5594', top: '#7a86d6', topLight: '#c4cdfb', edge: '#10122c' },
}
const size = 16
const columns = 8

/** How far a pixel is from each open side, or far away from a side with more rock beyond it. */
function depth(open: number, x: number, y: number) {
  const far = 99
  return {
    up: open & 1 ? y : far,
    right: open & 2 ? size - 1 - x : far,
    down: open & 4 ? size - 1 - y : far,
    left: open & 8 ? x : far,
  }
}

function rockPixel(stone: Stone, open: number, look: number, x: number, y: number): Paint {
  const { up, right, down, left } = depth(open, x, y)
  const side = Math.min(left, right)
  // Two open sides that meet have their corner knocked off.
  if (up + side < 2 || down + side < 3) return clear
  const seed = look + 1
  const cap = 3 + Math.floor(noise(x / 3, 0, seed) * 3)
  if (up === 0) return colour(stone.topLight)
  if (up < cap) return colour(speck(x, y, seed) > 0.86 ? stone.topLight : stone.top)
  if (up === cap) return colour(stone.edge)
  const near = Math.min(side, down)
  if (near === 0) return colour(stone.edge)
  if (left === 1 || left === 2) return colour(stone.light)
  if (right === 1 || down === 1) return colour(stone.deep)
  // Courses of worn blocks, so the rock has a grain without shouting.
  const course = Math.floor(y / 8)
  const shift = (course % 2) * 8
  const joint = y % 8 === 7 || (x + shift + (look % 2) * 4) % 16 === 15
  const grain = noise(x / 5, y / 4, seed)
  const body = blend(colour(stone.deep), colour(stone.rock), 0.35 + grain * 0.65)
  if (joint) return blend(body, colour(stone.deep), 0.5)
  if (y % 8 === 0) return blend(body, colour(stone.light), 0.28)
  return speck(x, y, seed) > 0.992 ? colour(stone.light) : body
}

function ledgePixel(x: number, y: number, look: number): Paint {
  if (y > 5) return (x === 3 || x === 12) && y < 9 ? colour('#5b3a34') : clear
  if (y === 0) return colour('#ffdc9a')
  if (y === 5) return colour('#4a2c30')
  if ((x + look * 5) % 16 === 0) return colour('#5b3a34')
  return speck(x, y, look) > 0.8 ? colour('#a4683f') : colour('#c98650')
}

function sheet(stone: Stone) {
  return picture(columns * size, Math.ceil((tileCount - 1) / columns) * size, (x, y) => {
    const number = Math.floor(y / size) * columns + Math.floor(x / size) + 1
    if (number >= tileCount) return clear
    if (number >= ledgeTile) return ledgePixel(x % size, y % size, number - ledgeTile)
    const open = Math.floor((number - 1) / looks)
    return rockPixel(stone, open, (number - 1) % looks, x % size, y % size)
  })
}

export const tileSheets = Object.fromEntries(
  Object.entries(stones).map(([mood, stone]) => [`tiles-${mood}`, () => sheet(stone)]),
)
