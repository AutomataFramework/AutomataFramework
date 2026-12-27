import { bricks, grain, iron, night, stone, wood } from '../cellar/stone.ts'
import { picture, sprite } from '../cellar/art.ts'

export const pillars = [
  { x: 262, y: 100 },
  { x: 430, y: 140 },
]
export const walls = [
  [0, 0, 640, 20],
  [0, 196, 640, 24],
  [0, 344, 640, 16],
  [0, 20, 16, 324],
  [624, 20, 16, 324],
] as const
const floor = [0x898494, 0x9490a1, 0x9c97a6, 0x8f8b9e]
const hall = [0xa78670, 0xa98e79, 0xb09b89, 0x998475]
const blocks = [stone[0], stone[1], stone[2], stone[1]]
function masonry(x: number, y: number) {
  for (const [left, top, width, height] of walls) {
    if (x < left || x >= left + width || y < top || y >= top + height) continue
    const row = y - top
    if (!row || row === height - 1) return night
    if (row === 1 || row === height - 7) return stone[4]
    if (row > height - 7) return x % 16 ? stone[0] : iron
    return bricks(x, row, 24, 8, 19, blocks, night)
  }
  for (const pillar of pillars) {
    const dx = x - pillar.x + 0.5,
      dy = y - pillar.y + 0.5
    const radius = Math.hypot(dx, dy)
    if (radius > 11) continue
    if (radius > 10) return night
    if (radius > 8) return dx + dy < 0 ? stone[4] : stone[0]
    if (radius > 7) return iron
    if (radius > 5) return dx + dy < 0 ? stone[1] : stone[3]
    return radius < 3 ? stone[2] : stone[4]
  }
  const post = Math.max(Math.abs(x - 159.5), Math.abs(y - 275.5))
  if (post < 7) return post > 6 ? night : post > 4 ? wood[2] : post > 3 ? wood[0] : wood[3]
  const warm = y > 220
  if ((y < 32 || y > 332 || Math.abs(y - 208) < 24) && x % 80 < 26) {
    const side = x % 80
    if (side === 0 || side === 25 || y % 12 === 0) return night
    if (side === 2 || side === 23 || y % 12 === 2) return wood[3]
    if (side === 4 || side === 21) return iron
    return side % 6 ? wood[1] : wood[0]
  }
  if (x > 552 && x < 604 && Math.abs(y - 282) < 20) {
    const step = Math.abs(y - 282)
    return step >= 18 ? stone[3] : x % 7 === 0 ? night : x % 7 === 1 ? stone[3] : stone[0]
  }
  const tile = bricks(x, y, warm ? 24 : 32, 16, 12, warm ? hall : floor, 0x635973)
  if (grain(x >> 1, y >> 1, 71) < 0.015) return warm ? wood[2] : stone[1]
  return tile
}
export function artwork() {
  return {
    room: picture(640, 360, masonry),
    scout: sprite(
      [
        '....kkk....',
        '..kkccck...',
        '.kccgggcck.',
        '.kcgggghck.',
        'kccgggggckk',
        'kccgggggkfk',
        'kccggggkgfk',
        '.kccgggkffk',
        '.kkccckffk.',
        'kbbkkkookk.',
        'kbbooobbbfk',
        '.kbbkkbbkk.',
        '..kk..kk...',
      ],
      { k: night, c: 0x32735f, g: 0x63bc93, h: 0xb7db93, b: wood[2], o: 0xff9237, f: 0xffdeac },
    ),
    lens: sprite(['kkk...', 'bwwk..', 'bwwwwk', 'bwwk..', 'kkk...'], { k: iron, b: stone[3], w: 0xe5faff }),
    lantern: sprite(
      [
        '...kkk...',
        '..k...k..',
        '.kkkkkkk.',
        '..koook..',
        '.koyyyok.',
        '.kywwwyk.',
        '.kywwwyk.',
        '.koyyyok.',
        '..koook..',
        '.kkkkkkk.',
        '..kkkkk..',
      ],
      { k: iron, o: 0xe28741, y: 0xffcd6a, w: 0xfff7cc },
    ),
  }
}
