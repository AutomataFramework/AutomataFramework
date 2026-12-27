import { bricks, grain, iron, night, stone, wood } from '../cellar/stone.ts'
import { picture, sprite } from '../cellar/art.ts'

export const pillars = [
  { x: 262, y: 100 },
  { x: 430, y: 140 },
]
export const octagon = Array.from({ length: 8 }, (_, index) => {
  const angle = ((index + 0.5) * Math.PI) / 4
  return { x: Math.round(11 * Math.cos(angle)), y: Math.round(11 * Math.sin(angle)) }
})
const post = [160, 276, 14, 14] as const
export const walls = [
  [-400, 12, 1500, 12],
  [-400, 168, 1500, 14],
  [-400, 344, 1500, 12],
  [-14, 12, 14, 344],
  [624, 162, 14, 200],
  post,
] as const
const floor = [0x686881, 0x75758e, 0x818194, 0x8a8a94]
const hall = [stone[0], stone[1], stone[2], stone[3]]
const red = [0x844a48, 0x955351, 0x72414a, 0xa05b52]
const rock = [0x38364e, 0x49465e, 0x413d57, 0x514c63]
const mortar = 0x2a2838

function cap(x: number, depth: number, size: number) {
  if (!depth || depth === size - 1) return night
  if (depth === 1) return stone[4]
  return bricks(x, depth, 24, size, 19, hall, iron)
}
function passage(x: number, y: number, main: boolean) {
  if (main && x >= -14 && x < 0 && y >= 12 && y < 356) return cap(y, x + 14, 14)
  if (main && x >= 624 && x < 638 && y >= 162 && y < 362) return cap(y, x - 624, 14)
  if (y < 12 || y >= 356 || (main && (x < 0 || (x >= 638 && y >= 182))))
    return bricks(x, y + 120, 32, 16, 73, rock, night)
  if (y < 24) return cap(x, y - 12, 12)
  if (y < 60) return bricks(x, y - 24, 20, 9, 13, red, mortar)
  if (y < 168) {
    if (!(x % 16) || !((y - 60) % 18)) return mortar
    return floor[Math.floor(grain(Math.floor(x / 16), Math.floor((y - 60) / 18), 12) * floor.length)]
  }
  if (y < 182) return cap(x, y - 168, 14)
  if (y < 222) return bricks(x, y - 182, 20, 10, 35, red, mortar)
  if (y < 344) return bricks(x, y - 222, 24, 16, 12, hall, mortar)
  return cap(x, y - 344, 12)
}
function fittings(x: number, y: number) {
  for (const pillar of pillars) {
    const dx = x - pillar.x + 0.5
    const dy = y - pillar.y + 0.5
    const radius = Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) / 1.4)
    if (radius > 10) continue
    if (radius > 9) return night
    if (radius > 7) return dx + dy < 0 ? stone[4] : stone[0]
    if (radius > 6) return iron
    return radius < 4 ? stone[2] : dx + dy < 0 ? stone[1] : stone[3]
  }
  const side = Math.max(Math.abs(x - post[0] - 6.5), Math.abs(y - post[1] - 6.5))
  if (side < 7) return side > 6 ? night : side > 4 ? wood[2] : side > 3 ? wood[0] : 0x9e774f
  const stand = Math.hypot(x - 120, y - 286)
  if (stand <= 4.2) return stand > 3 ? night : stand > 2 ? wood[2] : iron
}

export function artwork() {
  return {
    room: picture(640, 600, (x, y) => fittings(x, y - 120) ?? passage(x, y - 120, true)),
    west: picture(640, 600, (x, y) => passage(x - 640, y - 120, true)),
    east: picture(640, 600, (x, y) => passage(x + 640, y - 120, true)),
    passage: picture(640, 600, (x, y) => passage(x, y - 120, false)),
    scout: sprite(
      [
        '.....kkkkk......',
        '...kkccccck.....',
        '..kccgggggck....',
        '.kccgghhgggck...',
        '.kcgghgggggck...',
        'kccgggggggggck..',
        'kccgggggkkkkkk..',
        'kccggggkffffk...',
        'kccgggkffkfkk...',
        'kccgggkffkffk...',
        '.kccggkfffffk...',
        '..kkccckffkk....',
        '...koooookk.....',
        '..kkbooobgkk..kk',
        '.kbbkccggggkkkff',
        '.kbwkcgggggggkff',
        '.kbwkccggggggkkk',
        '.kbbkccgggkkk...',
        '.kbbkccggggk....',
        '..kkkccggggk....',
        '...kbbbbbbbk....',
        '...kbboobbbk....',
        '...kccccccck....',
        '...kccckccck....',
        '...kccckccck....',
        '...kccck.ccck...',
        '...kbbbk.kbbk...',
        '..kbbwbk.kbwwk..',
        '..kbbbbkkbbbbbk.',
        '..kkkkkkkkkkkkk.',
      ],
      { k: night, c: 0x32735f, g: 0x63bc93, h: 0xb7db93, b: wood[2], w: 0x9e774f, o: 0xff9237, f: 0xffdeac },
    ),
    lens: sprite(['...kkk', 'kkkbbw', 'bbbbww', 'kkkbbw', '...kkk'], { k: iron, b: stone[3], w: 0xe5fafe }),
    flame: sprite(['..o..', '..yo.', '.oyo.', '.oyyo', 'oywyo', 'oywwo', 'oywyo', '.oyo.'], {
      o: 0xe28741,
      y: 0xffcd6a,
      w: 0xfff7cc,
    }),
  }
}
