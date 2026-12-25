import { Fn, array, element, float, uvec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/** The 4 × 4 order in which ordered coverage fills the pixels of a cell. */
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const

/** The least opacity that fills a pixel. A thing that fades leaves out each pixel whose threshold is above its own. */
export const bayerThreshold = Fn(([pixel]: [Node<'vec2'>]) => {
  const cell = uvec2(pixel).mod(uvec2(4)).toVar()
  const order = array(bayer.map((place) => float(place)))
  return (element(order, cell.x.add(cell.y.mul(4))) as unknown as Node<'float'>).add(0.5).div(16)
})
