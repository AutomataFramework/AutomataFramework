import type { Patch3D } from '../garment-detail/patch.ts'

type Slot = { x: number; y: number; width: number; height: number }
/** Pixels between two rectangles, so mip levels do not bleed. */
export const margin = 4

/** Shelf-pack patches by their size in metres. Every patch gets the same texel density, times its `detail`. */
export function packPatches3D(patches: Patch3D[], width: number, height: number) {
  const order = patches.map((_, i) => i).toSorted((a, b) => size(b, 1).height - size(a, 1).height || a - b)
  function size(index: number, scale: number) {
    const patch = patches[index]!
    const side = (metres: number) => Math.max(6, Math.round(metres * patch.detail * scale)) + 2 * margin
    return { width: Math.min(width, side(patch.width)), height: side(patch.height) }
  }
  function attempt(scale: number) {
    const slots: Slot[] = []
    let x = 0,
      y = 0,
      shelf = 0
    for (const index of order) {
      const box = size(index, scale)
      if (x + box.width > width) {
        x = 0
        y += shelf
        shelf = 0
      }
      shelf = Math.max(shelf, box.height)
      if (y + box.height > height) return
      slots[index] = { x: x + margin, y: y + margin, width: box.width - 2 * margin, height: box.height - 2 * margin }
      x += box.width
    }
    return slots
  }
  let scale = 2600
  for (let slots = attempt(scale); ; slots = attempt(scale)) {
    if (slots) return slots
    scale *= 0.97
    if (scale < 20) throw new Error('Use fewer panels and trims so the clothes fit the texture.')
  }
}
