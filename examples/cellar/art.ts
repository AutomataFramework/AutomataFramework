import { bricks, grain, iron, night, rack, stone, wall, wood } from './stone.ts'

type Pixel = (x: number, y: number) => number | undefined
export function picture(width: number, height: number, sample: Pixel) {
  const canvas = new OffscreenCanvas(width, height)
  const brush = canvas.getContext('2d')!
  const image = brush.createImageData(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const colour = sample(x, y)
      if (colour !== undefined)
        image.data.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], (x + y * width) * 4)
    }
  brush.putImageData(image, 0, 0)
  return canvas.convertToBlob()
}
export function sprite(rows: string[], palette: Record<string, number>) {
  return picture(rows[0]!.length, rows.length, (x, y) => palette[rows[y]![x]!])
}
const flame = { r: 0xd9481f, o: 0xff9a2e, y: 0xffd45a, w: 0xfff6d0 }
export function fire() {
  return sprite(
    ['...r...', '..ror..', '..oyo.r', '.royor.', '.oyyyo.', 'royywyo', 'oyywwyo', 'oyywwyo', '.oywyo.', '..ooo..'],
    flame,
  )
}
const glint = 0x6d6878
function pillar(x: number, y: number) {
  const end = y < 12 || y >= 184
  const edge = Math.min(x, 31 - x) - (end ? 0 : 4)
  if (edge < 0) return
  if (!edge || [0, 11, 184, 195].includes(y)) return night
  if (end) return y === 1 || y === 185 ? stone[4] : x < 4 ? stone[3] : x > 27 ? stone[1] : stone[2]
  if ((x - 4) % 6 === 0) return 0x3a3852
  return x < 10 ? stone[3] : x > 22 ? stone[1] : stone[2]
}
function barrel(x: number, y: number) {
  if (Math.min(x, 43 - x) < 4 - Math.round(4 * (1 - Math.abs(y - 16) / 16))) return
  if (y === 0 || y === 31) return night
  if (y === 6 || y === 25) return iron
  if (y === 7 || y === 26) return glint
  return (x + 2) % 7 === 0 ? wood[0] : Math.abs(x - 22) < 8.8 ? wood[2] : wood[1]
}
function fittings(x: number, y: number) {
  if (y >= 104 && y < 300 && x >= 250 && x < 282) return pillar(x - 250, y - 104)
  if (y >= 268 && y < 300 && x >= 52 && x < 96) return barrel(x - 52, y - 268)
  if (y >= 26 && y < 80 && x === 520 + Number(y % 4 >= 2)) return iron
  if (x >= 514 && x <= 526 && ((y >= 80 && y <= 82) || y === 93 || y === 94)) return iron
  if (y >= 83 && y <= 92 && x >= 515 && x <= 525 && (x === 515 || x === 525 || y === 92)) return iron
  if (y >= 152 && y < 156 && x >= 168 && x < 173) return glint
  if (y >= 156 && y < 159 && x >= 166 && x < 175) return iron
  if (y >= 159 && y < 173 && x >= 169 && x < 172) return iron
  if (y >= 246 && y < 250 && x >= 296 && x < 356) return y === 246 ? wood[3] : y === 249 ? wood[0] : wood[2]
  if (y >= 250 && y < 258 && ((x >= 300 && x < 303) || (x >= 348 && x < 351))) return iron
  if (y >= 280 && y < 283 && x >= 104 && x < 144) return y === 280 ? wood[3] : wood[1]
  if (y >= 283 && y < 300 && ((x >= 108 && x < 111) || (x >= 137 && x < 140))) return wood[0]
}
function foreground(x: number, y: number) {
  const edge = 0x221d33,
    shade = 0x0f0c18
  if (y >= 336) return y === 336 ? edge : y < 339 ? 0x17132a : shade
  if (y >= 286 && x < 52) return y === 286 || x === 51 ? edge : (x + 40 + y - 286) % 23 === 0 ? 0x16122a : shade
  if (y >= 246 && x >= 10 && x < 50) return y === 246 || x === 49 ? edge : shade
  const side = 593 - Math.round(5 * (1 - Math.abs(y - 314) / 22))
  if (y >= 292 && x >= side) return y === 301 || y === 325 ? 0x1c1830 : x === side ? edge : shade
  if (y < 230 && x === 612 + ((y >> 2) & 1)) return shade
}
const masonry = [stone[0], stone[1], stone[2], stone[1]]
const recess = [0x37334b, 0x403955, 0x514762, 0x443d56]
function vault(x: number, y: number, below: boolean) {
  const across = (x % 160) - 80
  const height = y % 180
  const radius = Math.hypot(across, Math.min(0, height - 92))
  if (height < 8) {
    if (height === 0) return x % 32 === 0 ? stone[0] : night
    if (height === 1) return x % 32 === 0 ? night : stone[2]
    return x % 32 === 0 ? night : x % 16 === 8 && (height === 3 || height === 6) ? stone[1] : iron
  }
  if (radius < 60) return bricks(x, y, 20, 10, 14, recess, night)
  if (radius < 72) {
    const joint = height < 92 ? Math.atan2(height - 92, across) * 5 : height / 16
    if (Math.abs(joint % 1) < 0.09) return night
    return below ? stone[0] : stone[3]
  }
  return bricks(x, y, 32, 15, 21, below ? recess : masonry, night)
}

export function artwork() {
  return {
    far: picture(640, 360, rack),
    chamber: picture(640, 336, wall),
    slab: picture(640, 24, (x, y) => foreground(x, y + 336)),
    upper: picture(640, 360, (x, y) => vault(x, y, false)),
    lower: picture(640, 360, (x, y) => vault(x, y, true)),
    cellar: picture(640, 336, (x, y) => fittings(x, y) ?? wall(x, y)),
    front: picture(640, 360, foreground),
    fire: fire(),
    smoke: picture(11, 46, (x, y) => {
      const rise = 45 - y
      const offset = x - 5 - Math.round(Math.sin(rise * 0.22) * 3)
      if (Math.abs(offset) <= (rise > 30 ? 1 : 2) && grain(x + 165, 140 - rise, 7) < 0.8) return 0xe6e2f0
    }),
    glass: picture(9, 8, () => 0xffd59a),
    wick: sprite(['..r..', '.ror.', '.oyo.', 'oywyo', 'oywyo', '.ooo.'], flame),
    potion: sprite(
      [
        '...cc...',
        '...cc...',
        '...kk...',
        '...kk...',
        '..kGGk..',
        '.kGgGGk.',
        'kGgGGGGk',
        'kGgGGGGk',
        'kGGGGGgk',
        'kGGGGGGk',
        'kGGGGGGk',
        '.kGGGGk.',
        '..kkkk..',
      ],
      { c: 0x8a5a34, k: 0x2fae8c, G: 0x6ef2c3, g: 0xd9fff1 },
    ),
    crystal: sprite(
      [
        '.....l.....',
        '....lC.....',
        '....CCc..l.',
        '...lCCc.lC.',
        '.l.CCCc.CCc',
        'lC.CCCccCCc',
        'CCcCCCccCCc',
        'CCcCCCcCCCc',
        'kkkkkkkkkkk',
      ],
      { c: 0x7652c9, C: 0xb48cff, l: 0xefe2ff, k: 0x3a2a5a },
    ),
    jar: sprite(['.kkk.', 'kJJJk', 'JJjJJ', 'JJjJJ', 'JJjJJ', 'JJJJJ', 'kJJJk', '.kkk.'], {
      k: wood[0],
      J: 0xa0684a,
      j: 0xc08a62,
    }),
    bottle: picture(10, 18, (x, y) => {
      if ((y < 6 && (x < 3 || x > 6)) || (y === 6 && (x === 0 || x === 9))) return
      return x === 2 && y > 7 && y < 16 ? 0xe8fbff : 0x9fd4e6
    }),
    cup: picture(7, 8, (x, y) => (x === 0 || x === 6 || y === 7 ? night : y === 0 ? glint : stone[2])),
  }
}
