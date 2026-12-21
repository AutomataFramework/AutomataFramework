import { clamp, parseJson, type Result } from '@automataframework/core'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkPixels, type Picture } from '../pictures/picture.ts'
export type Palette3D = readonly string[]
// Resurrect 64 in inspection order. Ties keep the first swatch.
export const resurrect64: Palette3D = Object.freeze(
  `2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2
   c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b
   fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954
   4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73
   91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
   0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6
   8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f
   cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0`
    .split(/\s+/)
    .map((hex) => '#' + hex),
)

// Convert sRGB to Oklab so equal distances have a similar visual weight.
function oklab(hex: string) {
  const linear = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  const red = linear(1),
    green = linear(3),
    blue = linear(5)
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ] as const
}

const valid = /^#[0-9a-f]{6}$/i
export function readPalette3D(input: unknown, file = 'palette.json'): Result<Palette3D> {
  const fail = (line: number, message: string): Result<never> => ({
    ok: false,
    problems: [{ file, line, message, fix: 'List 1 to 256 different #rrggbb colours.' }],
  })
  if (input === 'resurrect64') return { ok: true, value: resurrect64 }
  const parsed = typeof input === 'string' ? parseJson(input) : { ok: true as const, value: input, lineOf: () => 1 }
  if (!parsed.ok) return fail(parsed.line, parsed.message)
  const { value, lineOf } = parsed
  const path = Array.isArray(value) ? [] : ['colours']
  const list = value && typeof value === 'object' && 'colours' in value ? value.colours : value
  if (!Array.isArray(list) || !list.length) return fail(lineOf(path), 'Supply a nonempty colour list.')
  const colours = new Set<string>()
  for (const [index, item] of list.entries()) {
    const line = () => lineOf([...path, index])
    if (index >= 256) return fail(line(), 'A palette holds at most 256 colours.')
    if (typeof item !== 'string' || !valid.test(item)) return fail(line(), 'Write the colour as #rrggbb.')
    const hex = item.toLowerCase()
    if (colours.has(hex)) return fail(line(), hex + ' is repeated.')
    colours.add(hex)
  }
  return { ok: true, value: Object.freeze([...colours]) }
}

export function loadPalette3D(name: string, directory = '.'): Palette3D {
  if (name === 'resurrect64') return resurrect64
  if (!/^(?:[\w.-]+\/)*[\w.-]+\.json$/.test(name)) throw Error('Choose a local palette JSON file.')
  let file = directory
  for (const part of name.split('/')) {
    file = join(file, part)
    if (part === '..' || lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink() !== false)
      throw Error('Choose a local palette JSON file without symbolic links.')
  }
  if (!lstatSync(file).isFile()) throw Error('Choose a palette JSON file.')
  const result = readPalette3D(readFileSync(file, 'utf8'), name)
  if (result.ok) return result.value
  const { line, message } = result.problems[0]!
  throw Object.assign(Error(name + ' line ' + line + '. ' + message), { problems: result.problems })
}

function closest(swatches: ReturnType<typeof oklab>[], hex: string) {
  const [lightness, a, b] = oklab(hex)
  let nearest = 0
  let best = Infinity
  for (const [index, [light, greenRed, blueYellow]] of swatches.entries()) {
    const distance = (lightness - light) ** 2 + (a - greenRed) ** 2 + (b - blueYellow) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  }
  return nearest
}

export function nearestColour3D(palette: Palette3D, hex: string): string {
  if (!valid.test(hex)) throw Error('Write the colour as #rrggbb.')
  return palette[closest(palette.map(oklab), hex)]!
}

const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export function convertPicture3D(picture: Picture, palette: Palette3D, { dither = true } = {}): Picture {
  checkPixels(picture)
  const { width, height } = picture
  const pixels = new Uint8Array(picture.pixels)
  const swatches = palette.map(oklab)
  const values = palette.map((hex) => parseInt(hex.slice(1), 16))
  const cache = new Map<number, number>()
  for (let i = 0; i < width * height; i++) {
    const offset = i * 4
    const shift = dither ? 2 * order[((i % width) % 4) + 4 * (Math.floor(i / width) % 4)]! - 15 : 0
    const channel = (index: number) => clamp(pixels[offset + index]! + shift, 0, 255)
    const rgb = channel(0) * 65536 + channel(1) * 256 + channel(2)
    let colour = cache.get(rgb)
    if (colour === undefined) {
      colour = values[closest(swatches, '#' + rgb.toString(16).padStart(6, '0'))]!
      if (cache.size < 65536) cache.set(rgb, colour)
    }
    pixels[offset] = colour >> 16
    pixels[offset + 1] = colour >> 8
    pixels[offset + 2] = colour
  }
  return { width, height, pixels }
}
