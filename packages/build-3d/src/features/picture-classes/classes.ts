import { length3D } from '@automataframework/core'
import { dilateGutter } from '../pictures/gutter.ts'
import type { Picture } from '../pictures/picture.ts'
import { decodePicture } from '../platform-decode/picture.ts'
import type { OpenBrowser } from '../platform-decode/decode.ts'

export const classes = ['albedo', 'normal', 'orm', 'emissive', 'height', 'decal', 'sign', 'cubemap'] as const
export type Settings = { class: (typeof classes)[number]; fit?: boolean | undefined; flipGreen?: boolean | undefined }
const power = (side: number) => 2 ** Math.floor(Math.log2(side))

export function resize(image: Picture, width: number, height: number) {
  if (width === image.width && height === image.height) return image
  const pixels = new Uint8Array(width * height * 4)
  const dx = image.width / width,
    dy = image.height / height
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const left = x * dx,
        top = y * dy,
        right = Math.min(image.width, (x + 1) * dx),
        bottom = Math.min(image.height, (y + 1) * dy)
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0
        for (let row = Math.floor(top); row < bottom; row++)
          for (let column = Math.floor(left); column < right; column++) {
            const weight =
              (Math.min(bottom, row + 1) - Math.max(top, row)) * (Math.min(right, column + 1) - Math.max(left, column))
            sum += weight * image.pixels[(row * image.width + column) * 4 + channel]!
          }
        pixels[(y * width + x) * 4 + channel] = Math.round(sum / (dx * dy))
      }
    }
  return { width, height, pixels }
}

export const pictureLimit = (kind: string) => (['normal', 'albedo', 'orm'].includes(kind) ? 2048 : 1024)

export async function classify(data: Buffer, options: Settings, browser?: OpenBrowser) {
  const { image, alpha, spaces, platformDecode } = await decodePicture(data, browser)
  const { width, height, pixels } = image
  const kind = options.class
  const limit = pictureLimit(kind)
  if (Math.max(width, height) > limit) throw Error('Reduce the longest ' + kind + ' side to ' + limit + ' pixels.')
  const w = power(width),
    h = power(height)
  if ((w !== width || h !== height) && !options.fit)
    throw Error(`Use --fit to reduce ${width} by ${height} to ${w} by ${h} pixels.`)
  if (['normal', 'orm', 'height'].includes(kind) && spaces.has('srgb'))
    throw Error('Export the ' + kind + ' map as linear without an sRGB tag.')
  if (kind === 'albedo' && spaces.has('other')) throw Error('Convert the albedo profile to sRGB.')
  if (kind === 'albedo' && alpha) throw Error('Remove the alpha channel from the albedo.')
  const transparent = kind === 'decal' || kind === 'sign'
  const count = width * height,
    levels = new Uint32Array(256)
  let clear = false,
    opaque = false,
    rg = false,
    gb = false,
    rb = false,
    metal = 0
  for (let index = 0; index < count; index++) {
    const offset = index * 4
    const red = pixels[offset]!,
      green = pixels[offset + 1]!,
      blue = pixels[offset + 2]!,
      opacity = pixels[offset + 3]!
    levels[Math.max(red, green, blue)]!++
    if (kind === 'normal') {
      if (blue < 128 || Math.abs(length3D({ x: red - 127.5, y: green - 127.5, z: blue - 127.5 }) / 127.5 - 1) > 0.04)
        throw Error('Export unit normal vectors within 4 percent with blue at least half.')
      if (options.flipGreen) pixels[offset + 1] = 255 - green
    }
    if (kind === 'orm') {
      rg ||= red !== green
      gb ||= green !== blue
      rb ||= red !== blue
      if (blue <= 13 || blue >= 242) metal++
    }
    if (kind === 'height' && (red !== green || red !== blue)) throw Error('Use a single greyscale height channel.')
    if (transparent) {
      clear ||= opacity === 0
      opaque ||= opacity === 255
      const x = index % width,
        y = Math.floor(index / width)
      if (
        kind === 'sign' &&
        opacity &&
        (Math.min(x, width - x - 1) < width * 0.04 || Math.min(y, height - y - 1) < height * 0.04)
      )
        throw Error('Leave the outer 4 percent of the sign clear.')
    }
  }
  if (kind === 'orm' && !(rg && gb && rb)) throw Error('Pack three distinct channels into the ORM map.')
  if (kind === 'orm' && metal < count * 0.95)
    throw Error('Set metallic near zero or one for at least 95 percent of texels.')
  if (kind === 'emissive' && levels[0]! < count * 0.8) throw Error('Make at least 80 percent black or use albedo.')
  if (kind === 'height' && levels.filter(Boolean).length <= 16)
    throw Error('Supply more than 16 distinct height levels.')
  if (transparent && !(clear && opaque)) throw Error('Include both clear and opaque texels in the ' + kind + '.')
  if (transparent) {
    const mask = pixels.filter((_, index) => index % 4 === 3)
    const filled = dilateGutter(image, mask)
    pixels.set(filled.pixels)
    mask.forEach((value, index) => (pixels[index * 4 + 3] = value))
  }
  const min = levels.findIndex(Boolean),
    max = levels.findLastIndex(Boolean)
  const range =
    kind === 'albedo' ? { min, max, darkest: levels[min]! / count, brightest: levels[max]! / count } : undefined
  return {
    originalWidth: width,
    originalHeight: height,
    image: resize(image, w, h),
    platformDecode,
    range,
    transparent,
  }
}
