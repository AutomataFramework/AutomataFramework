// Lamps, doors, the last bell, light, and the coast far behind.
import { type Paint, blend, clear, colour, noise, picture, speck, strip } from './canvas.ts'

const ink = '#23233a'

/** A lamp on a post: dark, then two frames alight. The post stands on the bottom of its cell. */
const lamp = () =>
  strip(32, 3, (cell, x, y): Paint => {
    const across = Math.abs(x - 15.5)
    if (y > 28) return across < 5 ? colour(y === 29 ? '#c98650' : ink) : clear
    if (y > 16) return across < 1 ? colour('#8a5638') : across < 2 ? colour(ink) : clear
    if (y < 4) return across < y - 0.5 ? colour(ink) : clear
    if (y < 6) return across < 5 ? colour(y === 4 ? '#ffd166' : ink) : clear
    if (y > 14) return across < 5 ? colour(y === 15 ? '#ffd166' : ink) : clear
    if (across > 4.5) return clear
    if (across > 3.5) return colour(ink)
    if (!cell) return colour(y < 8 ? '#5d6f8f' : '#3a4664')
    const flame = Math.hypot((x - 15.5 + (cell - 1.5) * 0.8) * 1.5, y - 11.5)
    return colour(flame < 2 ? '#ffffff' : flame < 3.6 ? '#fff0a8' : '#ffb347')
  })

/** An arch of stone with morning on the other side. */
const doorway = () =>
  strip(32, 2, (cell, x, y): Paint => {
    const across = Math.abs(x - 15.5)
    const arch = y < 14 ? Math.hypot(across, (y - 14) * 1.05) : across
    if (y === 31) return clear
    if (arch > 11.5) return clear
    if (arch > 10.5) return colour(ink)
    if (arch > 7.5) return colour((Math.floor(y / 5) + (x < 16 ? 0 : 1)) % 2 ? '#e8c9a0' : '#c49a80')
    if (arch > 6.5) return colour(ink)
    const ray = noise(x / 3 + cell * 2, y / 9)
    return blend(colour('#fff6d8'), colour('#ffb86b'), y / 34 + ray * 0.35)
  })

/** The last bell, hanging in its frame, swung left, still and right. */
const bell = () =>
  strip(48, 3, (cell, x, y): Paint => {
    const across = x - 23.5
    if (y < 5) return Math.abs(across) < 21 ? colour(y === 0 ? '#ffe0a0' : y === 4 ? ink : '#a4683f') : clear
    const post = Math.abs(Math.abs(across) - 18.5)
    if (post < 2.5 && y < 47) return colour(post > 1.6 ? ink : '#8a5638')
    const swing = (cell - 1) * (y - 5) * 0.2
    const from = Math.abs(across - swing)
    const wide = y < 9 ? 1.5 : 5 + ((y - 9) / 24) ** 2 * 9 + (y > 30 ? 1.5 : 0)
    if (y < 34 && from < wide) {
      if (from > wide - 1.2 || y === 33) return colour(ink)
      return colour(across - swing < -wide * 0.35 ? '#fff0b0' : across - swing < wide * 0.3 ? '#ffc94d' : '#c9812f')
    }
    return Math.hypot(across - swing * 1.25, y - 36) < 3 ? colour(ink) : clear
  })

const soft = (size: number, paint: (far: number) => Paint) =>
  picture(size, size, (x, y) => paint(Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2)))
const glow = () => soft(64, (far) => colour('#ffffff', Math.max(0, 1 - far) ** 2))
const ripple = () => soft(128, (far) => colour('#ffffff', Math.max(0, 1 - Math.abs(far - 0.94) * 22)))
const mote = () => soft(8, (far) => colour('#ffffff', far < 0.95 ? 1 : 0))

const cloud = () =>
  picture(96, 32, (x, y): Paint => {
    const puffs = [
      [22, 20, 12],
      [40, 14, 14],
      [60, 17, 13],
      [76, 22, 9],
    ] as const
    const far = Math.min(...puffs.map(([left, top, size]) => Math.hypot(x - left, y - top) - size))
    if (far > 0 || y > 25) return clear
    return colour('#ffffff', y > 21 ? 0.55 : far > -3 && y < 18 ? 1 : 0.8)
  })

/** A row of hills that goes round, one colour, so the game can tint it. */
const hills = () =>
  picture(256, 96, (x, y): Paint => {
    const turn = (x / 256) * Math.PI * 2
    const top = 40 + Math.sin(turn * 2) * 14 + Math.sin(turn * 5 + 1) * 7 + Math.sin(turn * 11) * 2
    if (y < top) return clear
    const lit = y < top + 2
    return colour(lit ? '#ffffff' : '#dcdcdc')
  })

/** Sea stacks and an old lighthouse, one colour as well. */
const stack = () =>
  picture(256, 160, (x, y): Paint => {
    const columns = [
      [34, 18, 44],
      [96, 26, 84],
      [168, 14, 20],
      [220, 22, 66],
    ] as const
    for (const [index, [middle, wide, top]] of columns.entries()) {
      const lean = noise(y / 9, index * 7) * 8 - 4
      const from = Math.abs(x - middle - lean)
      if (index === 2) {
        // The lighthouse has straight sides, a gallery and a lamp room.
        const side = Math.abs(x - middle)
        if (y > top + 14 && side < 6 + (y - top) * 0.05) return colour(Math.floor(y / 16) % 2 ? '#ffffff' : '#c8c8c8')
        if (y > top + 11 && y <= top + 14 && side < 10) return colour('#ffffff')
        if (y > top + 3 && y <= top + 11 && side < 5) return colour('#ffffff')
        if (y > top - 3 && y <= top + 3 && side < (y - top + 4) * 0.8) return colour('#c8c8c8')
        continue
      }
      if (y > top + noise(x / 5, index) * 8 && from < wide * (0.7 + (y - top) * 0.004))
        return colour(speck(x >> 2, y >> 3, index) > 0.7 ? '#ffffff' : '#dcdcdc')
    }
    return clear
  })

/** Weed that grows on dry and drowned floors: three looks. */
const weed = () =>
  strip(16, 3, (cell, x, y): Paint => {
    for (let blade = 0; blade < 4; blade += 1) {
      const root = 2.5 + blade * 3.6 + cell
      const tall = 5 + speck(blade, cell, 3) * 8
      const up = 15 - y
      if (up > tall) continue
      const bend = Math.sin(up * 0.35 + blade + cell) * 1.4
      if (Math.abs(x - root - bend) < 0.9) return colour(blade % 2 ? '#ffffff' : '#bdbdbd')
    }
    return clear
  })

/** The torn front of the Undertow. It fades to nothing on its right. */
const darkEdge = () =>
  picture(48, 128, (x, y): Paint => {
    const turn = (y / 128) * Math.PI * 2
    const reach = 26 + Math.sin(turn * 3) * 9 + Math.sin(turn * 7 + 2) * 6 + (speck(0, y >> 1) - 0.5) * 6
    if (x > reach) return clear
    return x > reach - 2 ? colour('#7a4fe0') : colour('#0a0618')
  })

export const scenery = {
  'lamp-sheet': lamp,
  'door-sheet': doorway,
  'bell-sheet': bell,
  glow,
  ripple,
  mote,
  cloud,
  hills,
  stack,
  'weed-sheet': weed,
  'dark-edge': darkEdge,
}
