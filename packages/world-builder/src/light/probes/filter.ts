import { clamp } from '@automataframework/core'

// Average linear radiance before packing each mip as square-root RGB with a range of eight.
export function filterFace(pixels: Float64Array, size: number) {
  const levels: Uint8Array[] = []
  while (size >= 1) {
    levels.push(Uint8Array.from(pixels, (value) => Math.round(255 * Math.sqrt(clamp(value / 8)))))
    if (size === 1) break
    const next = new Float64Array(pixels.length / 4)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const target = (Math.floor(y / 2) * (size / 2) + Math.floor(x / 2)) * 3
        for (let channel = 0; channel < 3; channel++)
          next[target + channel]! += pixels[(y * size + x) * 3 + channel]! / 4
      }
    pixels = next
    size /= 2
  }
  return Buffer.concat(levels)
}
