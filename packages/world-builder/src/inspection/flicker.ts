import type { Picture } from '../pictures/picture.ts'
import type { Layers } from './metrics.ts'

type View = { station: string; look: string }
export type FrameRenderer = {
  render(view: View & { offset: number; layers: boolean }): Promise<Picture & { layers?: Layers }>
}
type Game = { __automata3D?: { inspect: FrameRenderer } }

/** Playwright serializes this function into the game page. Only the first frame and totals cross back. */
export async function captureFrames(
  view: View,
  inspection: FrameRenderer = (globalThis as Game)['__automata3D']!.inspect,
) {
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
  const encode = (bytes: Uint8Array) => (bytes as Uint8Array & { toBase64(): string }).toBase64()
  const first = await inspection.render({ ...view, offset: 0, layers: true })
  const { width, height, layers } = first
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    height < 1 ||
    first.pixels.length !== width * height * 4
  )
    throw new Error('Supply one pixel per texel.')
  if (width < 2) throw new Error('Use at least two columns for the slide.')
  if (Math.max(width, height) > 1920) throw new Error('Choose a native size no longer than 1,920 pixels.')
  const extra = layers && {
    ...layers,
    ownerIds: encode(new Uint8Array(layers.ownerIds.buffer, layers.ownerIds.byteOffset, layers.ownerIds.byteLength)),
    wide: layers.ownerIds instanceof Uint16Array,
    background: encode(layers.background),
    depth: encode(layers.depth),
  }
  // Renderers may reuse their pixel buffer on the next draw.
  const pixels = new Uint8Array(first.pixels)
  const previous = new Uint8Array(pixels.length)
  const changed = new Uint8Array(width * height)
  let differences = 0
  for (let frame = 1; frame < 60; frame++) {
    const offset = Math.max(0, frame - 29)
    // oxlint-disable-next-line no-await-in-loop -- each draw advances the same camera
    const next = await inspection.render({ ...view, offset, layers: false })
    if (next.width !== width || next.height !== height) throw new Error('Keep the native size fixed during inspection.')
    if (next.pixels.length !== pixels.length) throw new Error('Supply one pixel per texel.')
    const reference = offset ? previous : pixels
    for (let index = 0; index < changed.length; index++) {
      if (offset && index % width === width - 1) continue
      const start = index * 4
      const other = offset ? start + 4 : start
      if (
        reference[start] === next.pixels[other] &&
        reference[start + 1] === next.pixels[other + 1] &&
        reference[start + 2] === next.pixels[other + 2]
      )
        continue
      if (offset) differences++
      else changed[index] = 1
    }
    if (frame >= 29) previous.set(next.pixels)
  }
  return {
    width,
    height,
    pixels: encode(pixels),
    layers: extra,
    flicker: {
      still: changed.reduce((sum, pixel) => sum + pixel, 0) / changed.length,
      slide: differences / (30 * height * (width - 1)),
    },
  }
}
