import { seededRandom } from '../numbers/random.ts'
function image(width: number, height: number, colour: (x: number, y: number) => number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1)
    throw RangeError('Give the image positive whole dimensions.')
  const bytes: number[] = []
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const rgb = colour(x, y)
      bytes.push((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, 255)
    }
  return { width, height, bytes }
}
/** Fill an opaque image with one colour.
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param colour - Packed RGB value.
 * @example `createImageColour(8, 8, 0xff0000)`
 */
export function createImageColour(width: number, height: number, colour: number) {
  return image(width, height, () => colour)
}
/** Blend two colours vertically across an opaque image.
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param start - Top row RGB value.
 * @param end - Bottom row RGB value.
 * @example `createImageGradient(8, 8, 0, 0xffffff)`
 */
export function createImageGradient(width: number, height: number, start: number, end: number) {
  function channel(shift: number, row: number) {
    const from = (start >> shift) & 255,
      to = (end >> shift) & 255
    return Math.round(from + ((to - from) * row) / Math.max(1, height - 1)) << shift
  }
  return image(width, height, (_, row) => channel(16, row) | channel(8, row) | channel(0, row))
}
/** Make a checkerboard image with alternating squares.
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param first - RGB value of the top left square.
 * @param second - RGB value of the alternate squares.
 * @param size - Side of each square in pixels.
 * @example `createImageChecked(8, 8, 0, 0xffffff)`
 */
export function createImageChecked(width: number, height: number, first: number, second: number, size = 1) {
  return image(width, height, (x, y) => ((Math.floor(x / size) + Math.floor(y / size)) % 2 ? second : first))
}
/** Generate repeatable greyscale noise from a seed.
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param seed - Number that selects the noise pattern.
 * @example `createImageNoise(8, 8, 42)`
 */
export function createImageNoise(width: number, height: number, seed: number) {
  const next = seededRandom(seed)
  return image(width, height, () => Math.floor(next() * 256) * 0x010101)
}
