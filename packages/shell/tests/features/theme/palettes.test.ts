// Criterion 20: each colour-blind palette is measured, at each contrast level, the way the page shows it: the palette's
// colours on the shell's root, the level's own colours over them from `levels.css`. Words stay readable, the focus ring
// stands out, and the two players' colours still differ for the eyes each palette is for (Machado 2009, full strength).
import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'
import { playerDefaults } from '../../../../tools/src/features/check/contrast.ts'
import { lookOf, playerColours, showPlayers } from '../../../src/features/theme/default.ts'
import { signals } from '../../../src/features/signal-colours/signals.ts'
import { paletteCount } from '../../../src/features/player-chip/palettes.ts'

type Rgb = [number, number, number]
type Colours = Record<string, string>

/** Colour-vision deficiency at full strength, in linear RGB (Machado, Oliveira and Fernandes, 2009). */
const machado: Record<number, number[][]> = {
  1: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  2: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  3: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

const rgbOf = (hex: string): Rgb => {
  const full =
    hex.length === 4
      ? `#${hex
          .slice(1)
          .split('')
          .map((digit) => digit + digit)
          .join('')}`
      : hex
  const value = Number.parseInt(full.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}
const linear = (channel: number): number => {
  const part = channel / 255
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
}
const gamma = (part: number): number => {
  const clamped = Math.min(1, Math.max(0, part))
  return 255 * (clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055)
}
/** A colour as eyes with the palette's deficiency see it; palette 0 is seen as it is. */
const seenWith = (palette: number, colour: Rgb): Rgb => {
  const matrix = machado[palette]
  if (!matrix) return colour
  const light = colour.map(linear)
  return matrix.map((row) => gamma(row.reduce((sum, weight, i) => sum + weight * (light[i] ?? 0), 0))) as Rgb
}
const luminance = (colour: Rgb): number => {
  const [red = 0, green = 0, blue = 0] = colour.map(linear)
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
const contrast = (one: Rgb, two: Rgb): number => {
  const [light, dark] = [luminance(one), luminance(two)].toSorted((a, b) => b - a)
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
}
/** CIE76: the straight distance between two colours in CIELAB (D65). */
const deltaE = (one: Rgb, two: Rgb): number => {
  const lab = (colour: Rgb): number[] => {
    const [red = 0, green = 0, blue = 0] = colour.map(linear)
    const xyz = [
      (0.4124 * red + 0.3576 * green + 0.1805 * blue) / 0.95047,
      0.2126 * red + 0.7152 * green + 0.0722 * blue,
      (0.0193 * red + 0.1192 * green + 0.9505 * blue) / 1.08883,
    ].map((part) => (part > 216 / 24389 ? Math.cbrt(part) : (24389 / 27 / 116) * part + 16 / 116))
    const [x = 0, y = 0, z = 0] = xyz
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
  }
  const [a, b] = [lab(one), lab(two)]
  return Math.hypot(...a.map((part, i) => part - (b[i] ?? 0)))
}

/** The token names the CSS uses, by the theme's colour keys. */
const tokens: Record<string, string> = {
  '--page': 'page',
  '--words': 'words',
  '--muted': 'muted',
  '--button': 'button',
  '--button-words': 'buttonWords',
  '--primary': 'primary',
  '--primary-words': 'primaryWords',
  '--line': 'line',
  '--focus': 'focus',
}
const css = readFileSync(new URL('../../../src/features/screens/styles/levels.css', import.meta.url), 'utf8')
/** A contrast level's block from `levels.css`, laid over `colours` as the page lays it (a `var()` reads what is under). */
function withLevel(colours: Colours, level: number): Colours {
  if (level === 0) return colours
  const block = new RegExp(`\\.contrast-${level}\\s*>\\s*\\.layer\\s*\\{([^}]*)\\}`).exec(css)?.[1]
  if (block === undefined) throw new Error(`levels.css has no contrast-${level} block`)
  const next = { ...colours }
  for (const [, name = '', value = ''] of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const key = tokens[name]
    if (!key) continue
    const read = /^var\((--[\w-]+)\)$/.exec(value.trim())?.[1]
    next[key] = read ? (colours[tokens[read] ?? ''] ?? '') : value.trim()
  }
  return next
}

const palettes = Array.from({ length: paletteCount }, (_, palette) => palette)
const levels = [0, 1, 2]

test('there are four palettes, and the contrast levels both have their block in levels.css', () => {
  expect(paletteCount).toBe(4)
  expect(() => withLevel({}, 1)).not.toThrow()
  expect(() => withLevel({}, 2)).not.toThrow()
})

for (const palette of palettes)
  for (const level of levels)
    test(`palette ${palette}, contrast ${level}: words read, the focus ring shows, the players differ`, () => {
      const { colours: own } = lookOf(undefined, palette)
      const colours = withLevel(own as unknown as Colours, level)
      const pair = (one: string, two: string): number => contrast(rgbOf(colours[one] ?? ''), rgbOf(colours[two] ?? ''))
      expect(pair('words', 'page')).toBeGreaterThanOrEqual(4.5)
      expect(pair('buttonWords', 'button')).toBeGreaterThanOrEqual(4.5)
      expect(pair('primaryWords', 'primary')).toBeGreaterThanOrEqual(4.5)
      expect(pair('primary', 'page')).toBeGreaterThanOrEqual(3)
      expect(pair('focus', 'page')).toBeGreaterThanOrEqual(3)
      const inks = Object.values(signals(own, palette, level)).map(rgbOf)
      for (const ink of inks) expect(contrast(ink, rgbOf(colours['page'] ?? ''))).toBeGreaterThanOrEqual(3)
      for (const [index, ink] of inks.entries())
        for (const other of inks.slice(index + 1)) {
          const a = seenWith(palette, ink)
          const b = seenWith(palette, other)
          expect(contrast(a, b) >= 3 || deltaE(a, b) >= 40).toBe(true)
        }
      const [first = '', second = ''] = own.player
      const [one, two] = [rgbOf(first), rgbOf(second)].map((colour) => seenWith(palette, colour)) as [Rgb, Rgb]
      expect(contrast(one, two) >= 3 || deltaE(one, two) >= 40).toBe(true)
    })

test('More contrast at its top level keeps its own black, white and yellow under every palette', () => {
  for (const palette of palettes) {
    const colours = withLevel(lookOf(undefined, palette).colours as unknown as Colours, 2)
    expect([colours['page'], colours['words'], colours['primary'], colours['focus']]).toEqual([
      '#000',
      '#fff',
      '#ffea00',
      '#ffea00',
    ])
  }
})

test("a palette changes only colours, and a theme's own palette colours win over the shell's", () => {
  const theme = {
    format: 1 as const,
    id: 'theme',
    kind: 'theme' as const,
    colours: { page: '#101010', player: ['#ff0000', '#00ff00'] },
    palettes: { red: { player: ['#0000ff', '#ffff00'] } },
  }
  const normal = lookOf(theme)
  const red = lookOf(theme, 1)
  expect(red.colours.player).toEqual(['#0000ff', '#ffff00', '#3b0fb0', '#8f1d4f'])
  expect(red.colours.page).toBe('#101010')
  expect({ ...red, colours: normal.colours }).toEqual(normal)
  // Where the theme gives a palette nothing, the shell's own palette colours are used.
  expect(lookOf(theme, 2).colours.player).toEqual(lookOf(undefined, 2).colours.player)
  expect(lookOf(theme, 0)).toEqual(normal)
})

test('L9: four marks and game colours clear the page, button and unchanged held button in every palette', () => {
  const dark = JSON.parse(readFileSync(new URL('../../fixtures/themes/dark.json', import.meta.url), 'utf8'))
  for (const palette of palettes) {
    const light = lookOf(undefined, palette)
    expect(light.colours.player).toEqual(Object.values(playerDefaults)[palette]!)
    expect(light.colours.page).toBe('#f4f6f8')
    expect(light.colours.button).toBe('#e2e7ec')
    for (const look of [light, lookOf(dark, palette)]) {
      expect(contrast(rgbOf(look.colours.primary), rgbOf(look.colours.page))).toBeGreaterThanOrEqual(3)
      showPlayers(look)
      expect(look.playerMarks).toEqual(['circle', 'square', 'triangle', 'diamond'])
      expect(new Set(playerColours.get()).size).toBe(4)
      for (const colour of playerColours.get())
        for (const surface of [look.colours.page, look.colours.button])
          expect(contrast(rgbOf(colour), rgbOf(surface))).toBeGreaterThanOrEqual(3)
    }
  }
  showPlayers(lookOf(undefined))
})

test('short custom marks preserve the third and fourth shapes without wrapping', () => {
  const look = lookOf({ format: 1, id: 'theme', kind: 'theme', playerMarks: ['star', 'circle'] })
  expect(look.playerMarks).toEqual(['star', 'circle', 'triangle', 'diamond'])
})

test('A29: a theme can override one signal or give a palette its own', () => {
  const theme = {
    format: 1 as const,
    id: 'theme',
    kind: 'theme' as const,
    colours: { good: '#abcdef', bad: '#445566' },
    palettes: { red: { good: '#123456', warn: '#999999' } },
  }
  const at = (palette: number, level: number) => signals(lookOf(theme, palette).colours, palette, level)
  expect(at(0, 1)).toEqual({ good: '#abcdef', warn: '#8c5e00', bad: '#445566' })
  expect(at(0, 2)).toEqual({ good: '#3ddc84', warn: '#ffea00', bad: '#ff2d55' })
  expect(at(1, 2)).toEqual({ good: '#5cc8ff', warn: '#ffea00', bad: '#ff2d55' })
  expect(at(2, 0)).toEqual({ good: '#0a6fd6', warn: '#8c5e00', bad: '#5e0b2b' })
  expect(at(1, 0)).toEqual({ good: '#123456', warn: '#999999', bad: '#5e0b2b' })
})
