import type { Tilemap2D } from '@automataframework/2d'

export const size = 16
const rock = 1
export const rise = 2,
  fall = 3,
  plank = 4,
  buried = 5,
  lip = 6

function terrain(x: number, y: number) {
  if (x < 2 || x >= 38) return rock
  if ((y >= -22 && y <= -6 && y !== -7) || (y >= 25 && y < 40)) return 0
  if (y <= 2 || y >= 19 || x === 22 || x === 23) return rock
  if ((y === 9 && x <= 5) || (y === 13 && x >= 28 && x <= 32)) return rock
  if (y === 11 && x >= 9 && x <= 13) return plank
  for (const peak of [7, 16]) {
    const distance = Math.abs(x + 0.5 - peak)
    if (y === 18 && distance === 0.5) return rock
    if ((y === 17 && distance === 0.5) || (y === 18 && distance === 1.5)) return x < peak ? rise : fall
  }
  return 0
}

function tile(x: number, y: number) {
  const surface = terrain(x, y)
  if (surface !== rock) return surface
  if (!terrain(x, y - 1)) return lip
  for (let row = y - 1; row <= y + 1; row++)
    for (let column = x - 1; column <= x + 1; column++) if (terrain(column, row) !== rock) return rock
  return buried
}

export function dungeonMap(): Tilemap2D {
  const blocks: Record<string, number[]> = {}
  for (let y = -34; y <= 56; y++)
    for (let x = -14; x <= 54; x++) {
      const column = Math.floor(x / 32)
      const row = Math.floor(y / 32)
      const cells = (blocks[column + ',' + row] ??= Array<number>(1024).fill(0))
      cells[(y - row * 32) * 32 + x - column * 32] = tile(x, y)
    }
  return {
    format: 1,
    kind: 'tilemap2D',
    id: 'masonry',
    tiles: 'stone',
    tileSize: size,
    solid: {
      [rock]: 'solid',
      [rise]: 'slope-up',
      [fall]: 'slope-down',
      [plank]: 'one-way',
      [buried]: 'solid',
      [lip]: 'solid',
    },
    layers: [{ id: 'walls', blocks }],
  }
}
