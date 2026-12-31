import { encodePng } from '@automataframework/art'
import { clamp } from '@automataframework/core'

function invalid(): never {
  throw Error('Invalid or oversized Radiance image.')
}

const scale = (exponent: number) => (exponent ? 2 ** (exponent - 136) : 0)

export function radiancePng(bytes: Uint8Array): Uint8Array {
  const header = Buffer.from(bytes.subarray(0, 8192)).toString('latin1')
  const match = /^#\?(?:RADIANCE|RGBE)\r?\n(?:[^\r\n]+\r?\n)*\r?\n-Y (\d+) \+X (\d+)\r?\n/.exec(header)
  if (!match || /^FORMAT=(?!32-bit_rle_rgbe\r?$)/m.test(match[0])) invalid()
  const height = Number(match[1]),
    width = Number(match[2])
  if (!height || !width || width * height > 16 * 1024 * 1024) invalid()
  let position = match[0].length
  const read = () => bytes[position++] ?? invalid()
  const pixels = new Uint8Array(width * height * 4)
  for (let start = 0; start < pixels.length; start += width * 4) {
    if (bytes[position] === 2 && bytes[position + 1] === 2 && bytes[position + 2]! < 128) {
      position += 2
      if (read() * 256 + read() !== width) invalid()
      for (let channel = 0; channel < 4; channel++) {
        let column = 0
        while (column < width) {
          const code = read()
          const count = code > 128 ? code - 128 : code
          if (!count || column + count > width) invalid()
          const repeated = code > 128 ? read() : undefined
          for (let index = 0; index < count; index++) pixels[start + 4 * column++ + channel] = repeated ?? read()
        }
      }
    } else {
      let multiplier = 1
      for (let offset = start; offset < start + width * 4;) {
        const red = read(),
          green = read(),
          blue = read(),
          exponent = read()
        if (red === 1 && green === 1 && blue === 1) {
          const count = exponent * multiplier
          if (offset === start || multiplier > width || offset + 4 * count > start + width * 4) invalid()
          for (let index = 0; index < count; index++, offset += 4) pixels.copyWithin(offset, offset - 4, offset)
          multiplier *= 256
        } else {
          pixels.set([red, green, blue, exponent], offset)
          offset += 4
          multiplier = 1
        }
      }
    }
  }

  const luminance = new Float64Array(width * height)
  let count = 0
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const light = 0.2126 * pixels[offset]! + 0.7152 * pixels[offset + 1]! + 0.0722 * pixels[offset + 2]!
    const value = light * scale(pixels[offset + 3]!)
    if (value > 0) luminance[count++] = value
  }
  luminance.subarray(0, count).sort()
  const median = count ? (luminance[(count - 1) >> 1]! + luminance[count >> 1]!) / 2 : 0
  const exposure = median ? 0.18 / median : 0
  for (let offset = 0; offset < pixels.length; offset += 4) {
    const factor = exposure * scale(pixels[offset + 3]!)
    for (let channel = offset; channel < offset + 3; channel++) {
      const linear = pixels[channel]! * factor
      const mapped = linear / (1 + linear)
      const srgb = mapped <= 0.0031308 ? 12.92 * mapped : 1.055 * mapped ** (1 / 2.4) - 0.055
      pixels[channel] = Math.round(255 * clamp(srgb, 0, 1))
    }
    pixels[offset + 3] = 255
  }
  return encodePng(width, height, pixels)
}
