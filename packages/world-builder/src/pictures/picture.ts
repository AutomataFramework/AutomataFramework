import { z } from 'zod'

/** Row-major, eight-bit RGBA, including opaque pixels. */
export type Picture = { width: number; height: number; pixels: Uint8Array }

const positive = z.int().positive()
export function checkPixels({ width, height, pixels }: Picture, channels = 4) {
  positive.parse(width)
  positive.parse(height)
  if (pixels.length !== width * height * channels) throw new Error('Supply one pixel per texel.')
}

/**
 * Average whole boxes, counting only the pixels present in a partial edge box.
 * @param image - Source picture.
 * @param maximum - Maximum dimension in pixels.
 */
export function downscale(image: Picture, maximum = 2048): Picture {
  checkPixels(image)
  const factor = Math.ceil(Math.max(image.width, image.height) / positive.parse(maximum))
  if (factor === 1) return image
  const width = Math.ceil(image.width / factor),
    height = Math.ceil(image.height / factor)
  const pixels = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0,
          count = 0
        for (let row = y * factor; row < Math.min(image.height, (y + 1) * factor); row++)
          for (let column = x * factor; column < Math.min(image.width, (x + 1) * factor); column++) {
            sum += image.pixels[4 * (row * image.width + column) + channel]!
            count++
          }
        pixels[4 * (y * width + x) + channel] = Math.round(sum / count)
      }
    }
  return { width, height, pixels }
}
