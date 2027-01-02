// The small flat pictures: plants, lights in the air, rings on the water and the icon.
import { chance, lumps } from '../src/place.ts'
import { type Picture, blank, bytes } from './sculpt.ts'

type Pen = {
  dot(x: number, y: number, colour: string, alpha?: number): void
  line(
    from: readonly [number, number],
    to: readonly [number, number],
    bend: number,
    colours: readonly string[],
    wide?: number,
  ): void
}
/** A strip of square cells, each drawn by the same hand with a different number. */
function strip(size: number, count: number, draw: (pen: Pen, index: number) => void): Picture {
  const sheet = blank(size * count, size)
  for (let index = 0; index < count; index += 1) {
    const dot: Pen['dot'] = (x, y, colour, alpha = 255) => {
      const [column, row] = [Math.round(x), Math.round(y)]
      if (column < 0 || column >= size || row < 0 || row >= size) return
      sheet.rgba.set([...bytes(colour), alpha], (row * sheet.width + index * size + column) * 4)
    }
    draw(
      {
        dot,
        line([x1, y1], [x2, y2], bend, colours, wide = 1) {
          const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 1.5)
          for (let step = 0; step <= steps; step += 1) {
            const share = step / steps
            const x = x1 + (x2 - x1) * share * share + bend * share * (1 - share)
            const y = y1 + (y2 - y1) * share
            const colour = colours[Math.min(colours.length - 1, Math.floor(share * colours.length))]!
            for (let side = 0; side < wide; side += 1) dot(x + side, y, colour)
          }
        },
      },
      index,
    )
  }
  return sheet
}
/** Frames 0 to 3 are four plants. 4 to 7 are the same ones leaning, and 8 to 11 leaning more. */
const reed = () =>
  strip(56, 12, (pen, index) => {
    const [kind, lean] = [index % 4, Math.floor(index / 4) * 2.2]
    for (let blade = 0; blade < 7; blade += 1) {
      const foot = 20 + chance(blade, kind, 1) * 16
      const tall = 20 + chance(blade, kind, 2) * 26
      const side = (chance(blade, kind, 3) - 0.45) * 20
      const front = blade > 3
      pen.line(
        [foot, 55],
        [foot + side * 0.6 + lean * (tall / 30), 55 - tall],
        side * -0.4,
        front ? ['#1c4a4a', '#2b6b5c', '#4b9a70', '#93c983'] : ['#173a44', '#1f5250', '#2f7060'],
        blade % 3 ? 1 : 2,
      )
    }
    for (let stem = 0; stem < 1 + (kind % 3); stem += 1) {
      const foot = 24 + stem * 6
      const top = 9 + chance(stem, kind, 5) * 12
      pen.line([foot, 55], [foot + (stem - 1) * 3 + lean, top], 0, ['#2b5a50', '#5d7a58', '#8c8a58'])
      const x = foot + (stem - 1) * 3 + lean
      for (let down = 0; down < 9; down += 1)
        for (let across = -1; across < 2; across += 1)
          pen.dot(x + across, top + down, across < 0 ? '#93624a' : across ? '#4c2e34' : '#6e463c')
      pen.dot(x, top - 1, '#e2c287')
      pen.dot(x, top - 2, '#e2c287')
    }
  })
const tuft = () =>
  strip(24, 12, (pen, index) => {
    const [kind, lean] = [index % 4, Math.floor(index / 4) * 1.1]
    for (let blade = 0; blade < 8; blade += 1) {
      const foot = 7 + chance(blade, kind, 11) * 10
      const tall = 5 + chance(blade, kind, 12) * 10
      pen.line(
        [foot, 23],
        [foot + (foot - 12) * 0.7 + lean, 23 - tall],
        0,
        blade > 3 ? ['#2a6458', '#3f8767', '#7cc083'] : ['#1f504e', '#2f7060'],
      )
    }
    if (kind > 1)
      for (const [x, y] of [
        [6 + kind * 2 + lean, 9],
        [15 + lean, 12],
      ] as const) {
        pen.dot(x, y, '#ffe9b0')
        pen.dot(x + 1, y, '#e8a860')
        pen.dot(x, y + 1, '#e8a860')
      }
  })
const pebble = () =>
  strip(20, 4, (pen, index) => {
    const [wide, tall] = [4 + index, 3 + (index % 2) * 1.5]
    for (let y = -tall; y <= tall; y += 1)
      for (let x = -wide; x <= wide; x += 1) {
        if ((x / wide) ** 2 + (y / tall) ** 2 > 1) continue
        pen.dot(
          10 + x,
          18 - tall + y,
          y > tall * 0.7
            ? '#2a2433'
            : y < -tall * 0.35
              ? '#93898a'
              : x > wide * 0.3 || y > tall * 0.3
                ? '#4a4552'
                : '#6e6670',
        )
      }
  })
/** Lies on the water, seen from right above. */
const lily = () =>
  strip(40, 3, (pen, index) => {
    const size = 11 + index * 3
    for (let y = -size; y <= size; y += 1)
      for (let x = -size; x <= size; x += 1) {
        const far = Math.hypot(x, y)
        const way = Math.atan2(y, x)
        if (far > size - chance(Math.round(way * 5), index, 4) || (Math.abs(way - 0.6) < 0.24 && far > 2)) continue
        const vein = Math.abs(((way * 4) / Math.PI) % 1) < 0.12 && far > 3
        pen.dot(
          20 + x,
          20 + y,
          far > size - 2.2 ? '#74b98a' : vein ? '#5aa37c' : (x + y) % 5 === 0 ? '#2d6e60' : '#38806a',
        )
      }
    if (index !== 1) return
    for (let leaf = 0; leaf < 8; leaf += 1) {
      const way = (leaf * Math.PI) / 4
      for (let far = 1; far < 6; far += 1)
        pen.dot(17 + Math.cos(way) * far, 17 + Math.sin(way) * far, far > 3 ? '#fff0f4' : '#f0a9b8')
    }
    for (const [x, y] of [
      [17, 17],
      [18, 17],
      [17, 18],
    ] as const)
      pen.dot(x, y, '#ffd36a')
  })
/** Four sizes of a ring on the water. */
const ring = () =>
  strip(48, 5, (pen, index) => {
    const size = 4 + index * 4.6
    for (let step = 0; step < 220; step += 1) {
      const way = (step / 220) * Math.PI * 2
      if (chance(Math.floor(step / 9), index, 6) < index * 0.13) continue
      pen.dot(24 + Math.cos(way) * size, 24 + Math.sin(way) * size, '#a8e4d8', 220 - index * 40)
    }
  })
/** A soft round light for the air: a mote, and the glow round a lamp. */
const glow = () =>
  strip(64, 1, (pen) => {
    for (let y = 0; y < 64; y += 1)
      for (let x = 0; x < 64; x += 1) {
        const far = Math.hypot(x - 31.5, y - 31.5) / 32
        if (far < 1) pen.dot(x, y, '#ffffff', Math.round((1 - far) ** 2 * 255))
      }
  })
const mote = () =>
  strip(8, 2, (pen, index) => {
    for (const [x, y] of [
      [3, 3],
      [4, 3],
      [3, 4],
      [4, 4],
    ] as const)
      pen.dot(x, y, '#fff3c4')
    if (index)
      for (const [x, y] of [
        [2, 3],
        [5, 4],
        [3, 2],
        [4, 5],
      ] as const)
        pen.dot(x, y, '#e8b060')
  })

/** The dark under somebody's feet. */
const shade = () =>
  strip(48, 1, (pen) => {
    for (let y = 0; y < 48; y += 1)
      for (let x = 0; x < 48; x += 1) {
        const far = Math.hypot(x - 23.5, (y - 23.5) * 2) / 23
        if (far < 1) pen.dot(x, y, '#060a16', Math.round(Math.min(1, (1 - far) * 2.2) * 5) * 36)
      }
  })
/** A bank of mist, thick at the bottom. */
const mist = () =>
  strip(128, 2, (pen, index) => {
    for (let y = 0; y < 128; y += 1)
      for (let x = 0; x < 128; x += 1) {
        const [across, down] = [(x - 63.5) / 64, (y - 80) / (y < 80 ? 62 : 40)]
        const far = across * across + down * down
        const wisp = 0.45 + lumps(x, y, 32, 128, 30 + index) * 0.35 + lumps(x, y * 2, 16, 128, 40 + index) * 0.3
        if (far < 1) pen.dot(x, y, '#ffffff', Math.round((1 - far) ** 1.4 * wisp * 210))
      }
  })
/** Dry and dusty kinds of tuft, each in its own colours. */
const grass = (colours: readonly [string, string, string], tip?: string) => () =>
  strip(28, 12, (pen, index) => {
    const [kind, lean] = [index % 4, Math.floor(index / 4) * 1.3]
    for (let blade = 0; blade < 9; blade += 1) {
      const foot = 8 + chance(blade, kind, 21) * 12
      const tall = 7 + chance(blade, kind, 22) * 14
      const end = foot + (foot - 14) * 0.8 + lean
      pen.line([foot, 27], [end, 27 - tall], 0, blade > 3 ? colours : [colours[0], colours[1]])
      if (tip && blade > 5)
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [0, -1],
        ] as const)
          pen.dot(end + dx, 27 - tall + dy, tip)
    }
  })
/** A clump of dry red leaves at the end of a branch. */
const leaves = () =>
  strip(48, 3, (pen, index) => {
    for (let leaf = 0; leaf < 95; leaf += 1) {
      const way = chance(leaf, index, 26) * Math.PI * 2
      const far = Math.sqrt(chance(leaf, index, 27)) * 19
      const [x, y] = [24 + Math.cos(way) * far, 22 + Math.sin(way) * far * 0.62]
      const light = (22 - y) / 14 + chance(leaf, index, 28) * 0.8
      const ink = light > 0.9 ? '#e0644c' : light > 0.35 ? '#ad3440' : light > -0.3 ? '#741f34' : '#451428'
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [2, 1],
        [1, 1],
        [0, 1],
      ] as const)
        pen.dot(x + dx, y + dy, ink)
    }
  })
const fluff = () =>
  strip(28, 4, (pen, index) => {
    for (let hair = 0; hair < 60; hair += 1) {
      const way = chance(hair, index, 24) * Math.PI * 2
      const far = chance(hair, index, 25) * (6 + index)
      pen.dot(
        14 + Math.cos(way) * far * 1.4,
        22 - Math.abs(Math.sin(way)) * far,
        ['#4a4560', '#6a6484', '#8a84a4'][hair % 3]!,
      )
    }
  })
/** Five things worth keeping, each as it lies in the world. */
const keep = () =>
  strip(32, 5, (pen, index) => {
    const pictures = [
      [
        '...kkkk...',
        '..kiiiik..',
        '.kiiiiiik.',
        '..kyyyyk..',
        '..kywwyk..',
        '..kywwyk..',
        '..kyyyyk..',
        '.kiiiiiik.',
        '..kkkkkk..',
      ],
      [
        '..kkkkkkkk..',
        '.kwwwwwwwwk.',
        'kwwkwwwkwwwk',
        'kwwkwwwkwwsk',
        'kwwwwwwwwwsk',
        'kwwswwwswwsk',
        '.kwskwwskwk.',
        '..kk.kk.kk..',
      ],
      [
        'kbk.....kbk.',
        'kbk.....kbk.',
        'kbk.....kbk.',
        'kbbk...kbbk.',
        'kbbbk.kbbbk.',
        'kbkk..kbkk..',
        'kbk...kbk...',
        'kbk...kbk...',
        'kbk...kbk...',
        'kbk...kbk...',
        'kk....kk....',
      ],
      ['...kkkk...', '..kttttk..', '.ktitittk.', '.kttitisk.', '.ktititsk.', '.kttttisk.', 'kttttttssk', 'kkkkkkkkkk'],
      [
        '....kk....',
        '...krrk...',
        '....kk....',
        '..kyyyyk..',
        '.kywyyyok.',
        '.kywyyyok.',
        '.kywyyook.',
        'kyyyyyoook',
        'kkkkkkkkkk',
        '....kk....',
      ],
    ][index]!
    const inks: Record<string, string> = {
      k: '#1a1424',
      i: '#4b5775',
      y: '#ffd36a',
      w: '#fffbe6',
      s: '#b9b3cc',
      b: '#c08a58',
      t: '#c6cede',
      r: '#cb5c45',
      o: '#c4822f',
    }
    for (const [y, line] of pictures.entries())
      for (const [x, key] of [...line].entries()) {
        if (key === '.') continue
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const)
          pen.dot(16 - line.length + x * 2 + dx, 30 - pictures.length * 2 + y * 2 + dy, inks[key]!)
      }
  })
/** Washing. Frames 0 to 4 are five sheets, 5 to 9 the same ones lifted by the wind, 10 to 14 lifted more. */
const washing = () =>
  strip(64, 15, (pen, index) => {
    const [kind, blow] = [index % 5, Math.floor(index / 5)]
    const cloths = [
      ['#fff6e6', '#ead8cc', '#c9b2b8'],
      ['#f2c9b8', '#dba49c', '#b47d88'],
      ['#dfe6ea', '#b9c6d6', '#8f9ab8'],
      ['#fff0cf', '#e9cd9f', '#c39c80'],
      ['#e9b7b0', '#cc8890', '#9c6078'],
    ][kind]!
    for (let x = 2; x < 62; x += 1) {
      const wave = Math.sin(x * 0.2 + blow * 1.3) + Math.sin(x * 0.47 + kind) * 0.5
      const long = 56 - blow * 2 + Math.sin(x * 0.2 + blow * 1.3) * 2.4
      for (let y = 4; y < long; y += 1) {
        const fold = wave * Math.min(1, y / 22)
        let colour = cloths[fold > 0.45 ? 0 : fold > -0.65 ? 1 : 2]!
        if (kind === 1 && Math.floor(x / 6) % 2) colour = fold > -0.2 ? '#fbe6da' : '#d8b3ac'
        if (kind === 2 && (x % 12 === 5 || x % 12 === 6) && y % 12 > 4 && y % 12 < 7) colour = '#6f86b4'
        if (kind === 3 && y > long - 10 && y < long - 7) colour = '#c4644e'
        if (y > long - 2) colour = cloths[2]!
        pen.dot(x, y, colour)
      }
    }
    for (const x of [6, 32, 57])
      for (let y = 0; y < 8; y += 1) for (const dx of [0, 1]) pen.dot(x + dx, y, y > 5 ? '#7d5344' : '#e2be8b')
  })

/** The icon: Oti's hood under a crescent, seen from the front. */
const icon = () =>
  strip(64, 1, (pen) => {
    for (let y = 0; y < 64; y += 1)
      for (let x = 0; x < 64; x += 1) {
        const [cx, cy] = [Math.abs(x - 31.5), Math.abs(y - 31.5)]
        if (Math.max(cx, cy) > 31 || cx + cy > 57) continue
        pen.dot(x, y, y > 50 ? '#2f7f78' : y > 47 ? '#4fb09a' : y > 28 ? '#2a2560' : '#1d1a3c')
        const moon = (x - 46) ** 2 + (y - 16) ** 2 < 74 && (x - 50) ** 2 + (y - 13) ** 2 > 60
        if (moon) pen.dot(x, y, '#ffe6a8')
        const [dx, dy] = [x - 29, y - 38]
        const point = y > 9 && y < 30 && Math.abs(x - 29 - (30 - y) * 0.35) < (y - 8) * 0.62
        const round = dx * dx + dy * dy
        if (round < 270 || point) pen.dot(x, y, '#2c1530')
        if (round < 225 || (point && y > 12 && Math.abs(x - 29 - (30 - y) * 0.35) < (y - 11) * 0.6)) {
          const patch = (Math.floor(x / 7) + Math.floor(y / 7) * 2) % 5
          pen.dot(x, y, ['#ffbe62', '#6d86b8', '#fff0d8', '#d2694e', '#8fc096'][patch]!)
        }
        if (dx * dx + (dy - 4) ** 2 < 112) pen.dot(x, y, dy < -1 ? '#2b3350' : '#f8cba6')
        if ((Math.abs(dx) === 5 || Math.abs(dx) === 4) && dy > 3 && dy < 8) pen.dot(x, y, '#20182c')
        if (Math.abs(Math.abs(dx) - 7.5) < 1 && dy === 9) pen.dot(x, y, '#e58a78')
      }
  })

export const flat: Record<string, () => Picture> = {
  icon,
  shade,
  mist,
  straw: grass(['#a07a78', '#cda492', '#f3dcb8'], '#fff2d4'),
  rust: grass(['#4a1626', '#8a2634', '#cf5848']),
  leaves,
  fluff,
  keep,
  washing,
  reed,
  tuft,
  pebble,
  lily,
  ring,
  glow,
  mote,
}
