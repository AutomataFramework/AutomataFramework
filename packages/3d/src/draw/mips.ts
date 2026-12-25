import type { TextureSource3D } from '../geometry/batches.ts'
export function mip3D(source: TextureSource3D) {
  const width = Math.max(1, source.width >> 1),
    height = Math.max(1, source.height >> 1)
  const bytes = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * source.width) / width),
        right = Math.floor(((x + 1) * source.width) / width)
      const top = Math.floor((y * source.height) / height),
        bottom = Math.floor(((y + 1) * source.height) / height)
      for (let channel = 0; channel < 4; channel++) {
        let sum = 0
        for (let row = top; row < bottom; row++)
          for (let col = left; col < right; col++) sum += source.bytes[(row * source.width + col) * 4 + channel]!
        bytes[(y * width + x) * 4 + channel] = Math.round(sum / ((right - left) * (bottom - top)))
      }
    }
  return { width, height, bytes }
}
