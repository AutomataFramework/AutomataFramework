import { resurrect64 } from '@automataframework/art/pixels'
import { oklab, clamp, parseJson, type Result } from '@automataframework/core'
import { checkPixels, type Picture } from '../pictures/picture.ts'
/** Defines colours for 3D surface conversion. */
export type Palette3D = readonly string[]
export { resurrect64 }

const valid = /^#[0-9a-f]{6}$/i
/**
 * Reads up to 256 distinct colours and reports malformed entries by source line.
 * @param input - A colour array, an object with a colours array, JSON text or the name `resurrect64`.
 * @param file - Source path for diagnostics.
 */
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

/**
 * Returns the closest palette colour to a hexadecimal colour.
 * @param palette - Candidate colours.
 * @param hex - Source colour in hexadecimal.
 */
export function nearestColour(palette: Palette3D, hex: string): string {
  if (!valid.test(hex)) throw Error('Write the colour as #rrggbb.')
  return palette[closest(palette.map(oklab), hex)]!
}

const order = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/**
 * Maps RGB to the nearest palette colours in Oklab, preserving alpha. Ordered dithering defaults to on.
 * @param picture - Source image.
 * @param palette - Destination palette.
 */
export function convertPicture(picture: Picture, palette: Palette3D, { dither = true } = {}): Picture {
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
