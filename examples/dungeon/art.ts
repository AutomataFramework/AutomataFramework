import { picture, sprite, fire } from '../cellar/art.ts'
import { bricks, grain, iron, stone, wood, night } from '../cellar/stone.ts'
import { buried, fall, lip, plank, rise, size } from './map.ts'

const facing = [0xb0acc8, 0xa4a0bc, 0xbab6d2]
const recessed = [0x7b788c, 0x737084, 0x827f93]
const clay = [0x5f444b, 0x6b4e54, 0x543c46, 0x66545f]

function masonry(x: number, y: number, deep: boolean) {
  const mortar = deep ? 0x343146 : 0x4a4664
  const chipped = grain(x >> 1, y, 19) < 0.25 ? mortar + 0x121218 : mortar
  return bricks(x, y, 16, 8, 81, deep ? recessed : facing, chipped)
}

function sheet(across: number, y: number) {
  const tile = Math.floor(across / size) + 1
  const x = across % size
  if (tile === plank) {
    if (y >= 5) return
    return y === 0 ? wood[3] : y === 4 || !(x % 8) ? wood[0] : y === 1 ? wood[2] : wood[1]
  }
  const depth = tile === rise ? x + y - size + 1 : tile === fall ? y - x : tile === lip ? y : size
  if (depth < 0) return
  if (depth < 2) return depth === 1 && tile === lip ? 0xd2cee4 : 0xf0ecfa
  return masonry(x, y, tile === buried)
}

function background(x: number, y: number) {
  if (x % 160 < 14) return bricks(x, y, 14, 14, 92, [stone[1], stone[2]], 0x3a3852)
  return bricks(x, y, 20, 10, 91, clay, 0x2d2433)
}

function fittings(x: number, y: number) {
  if (y >= 48 && ((y < 150 && x === 440 + ((y >> 1) & 1)) || (y < 120 && x === 520 + ((y >> 1) & 1)))) return iron
  if (y >= 181 && y < 187 && (x === 150 || x === 151 || x === 214 || x === 215)) return iron
  for (const [left, top] of [
    [174, 242],
    [574, 238],
  ] as const) {
    if (x >= left && x < left + 5 && y >= top && y < top + 3) return iron
    if (x > left && x < left + 4 && y >= top - 4 && y < top + 13) return y < top ? night : iron
  }
}

function scout() {
  return sprite(
    [
      '......kkkk......',
      '....kkiHHikk....',
      '...kiHHHHHHHk...',
      '..kiHHHHHHHhHk..',
      '..kHHHkkkkHhhk..',
      '..kHHkSSSSkhhk..',
      '..kHkSSSSSSkhk..',
      '..kHkSeSSeSkhk..',
      '..kHkSSSSSSkhk..',
      '..khhksssskhhk..',
      '.kHHHhkkkkhhhhk.',
      'kiHHHHHTTHHhhhHk',
      'kHHHHhTTTthhhhhk',
      'kHHHhkTTTtkhhhhk',
      'kHHhkSkTTkSkhhhk',
      'kHHhkskbbkskhhhk',
      '.kHhkkTTTtkkhhk.',
      '.kHhkTTTTttkhhk.',
      '.kHHkTTTTttkhhk.',
      '.kHHhkTTTtkhhhk.',
      '..kHhkkkkkkhhk..',
      '...kkLLkkLlkk...',
      '....kLLkkLlk....',
      '....kLLkkLlk....',
      '....kLLkkLlk....',
      '....kLLkkLlk....',
      '...kOOOkkOOOk...',
      '..kOOOOkkOOOOk..',
      '..kOOOOkkOOOOk..',
      '..kkkkk..kkkkk..',
    ],
    {
      k: 0x1b1626,
      S: 0xf0c09a,
      s: 0xc58a6c,
      e: 0x1b1626,
      T: 0xc7a46a,
      t: 0x9a7a4a,
      b: 0xf2d16b,
      L: 0x3c3a5c,
      l: 0x2a2842,
      O: 0x4a2e22,
      H: 0x2f7f7a,
      h: 0x1f5458,
      i: 0x5fb8a6,
    },
  )
}
export function artwork() {
  return {
    brick: picture(640, 360, background),
    outer: picture(640, 360, (x, y) => masonry(x, y, true)),
    iron: picture(640, 360, fittings),
    stone: picture(size * lip, size, sheet),
    scout: scout(),
    fire: fire(),
  }
}
