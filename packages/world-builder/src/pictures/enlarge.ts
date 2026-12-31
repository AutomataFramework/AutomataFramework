import type { Picture } from './picture.ts'
export function enlarge(image: Picture, scale: number): Picture {
  const [width, height] = [image.width * scale, image.height * scale]
  const pixels = new Uint32Array(width * height)
  const bytes = image.pixels.byteOffset % 4 === 0 ? image.pixels : new Uint8Array(image.pixels)
  const source = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
  for (let row = 0; row < image.height; row++) {
    const start = row * scale * width
    for (let column = 0; column < image.width; column++) {
      const offset = start + column * scale
      pixels.fill(source[row * image.width + column]!, offset, offset + scale)
    }
    for (let copy = 1; copy < scale; copy++) pixels.copyWithin(start + copy * width, start, start + width)
  }
  return { width, height, pixels: new Uint8Array(pixels.buffer) }
}
