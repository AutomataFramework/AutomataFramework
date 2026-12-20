import { checkPixels, type Picture } from '../pictures/picture.ts'

function different(first: Uint8Array, second: Uint8Array, offset: number, shift = 0) {
  for (let channel = offset; channel < offset + 3; channel++)
    if (first[channel] !== second[channel + shift]) return true
  return false
}

/** Hold the same tick for 30 frames, then slide the picture right one pixel per step. */
export async function flicker(first: Picture, render: (offset: number) => Promise<Picture>) {
  checkPixels(first)
  const { width, height, pixels } = first
  if (width < 2) throw new Error('Use at least two columns for the slide.')
  const changed = new Uint8Array(width * height)
  let previous = pixels,
    differences = 0
  for (let frame = 1; frame < 60; frame++) {
    const offset = Math.max(0, frame - 29)
    // oxlint-disable-next-line no-await-in-loop -- each draw advances the same camera
    const next = await render(offset)
    checkPixels(next)
    if (next.width !== width || next.height !== height) throw new Error('Keep the native size fixed during inspection.')
    for (let index = 0; index < changed.length; index++) {
      if (!offset) {
        if (different(pixels, next.pixels, index * 4)) changed[index] = 1
      } else if (index % width < width - 1 && different(previous, next.pixels, index * 4, 4)) differences++
    }
    previous = next.pixels
  }
  return {
    still: changed.reduce((sum, pixel) => sum + pixel, 0) / changed.length,
    slide: differences / (30 * height * (width - 1)),
  }
}
