import { Fn, array, element, float, uvec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/** The 4 × 4 order in which ordered coverage fills the pixels of a cell. */
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const

/**
 * Returns the opacity threshold at one pixel of the repeating Bayer pattern.
 * @param args - Pixel coordinates in the scene picture.
 */
export const bayerThreshold = Fn(([pixel]: [Node<'vec2'>]) => {
  const cell = uvec2(pixel).mod(uvec2(4)).toVar()
  const order = array(bayer.map((place) => float(place)))
  return (element(order, cell.x.add(cell.y.mul(4))) as unknown as Node<'float'>).add(0.5).div(16)
})
