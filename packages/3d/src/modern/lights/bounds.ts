import type { PointLight3D } from '../materials/settings.ts'
import type { Command3D } from '../pbr/vertices.ts'
// Cull static geometry outside a local shadow volume. Skinned bounds move each frame.
const bounds = Symbol('bounds')
export function intersects3D({ atlas, vertices, shader }: Command3D, light: PointLight3D) {
  if (!atlas) return true
  let box = (vertices as { [bounds]?: number[] })[bounds]
  if (!box) {
    box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    const stride = shader.layout.widths.reduce((sum, width) => sum + width, 0)
    for (let i = 0; i < vertices.length; i += stride)
      for (let axis = 0; axis < 3; axis++) {
        const coordinate = vertices[i + axis]!
        box[axis] = Math.min(box[axis]!, coordinate)
        box[axis + 3] = Math.max(box[axis + 3]!, coordinate)
      }
    Object.defineProperty(vertices, bounds, { value: box, configurable: true })
  }
  const { x, y, z } = light.position3D
  const distance = [x, y, z].reduce(
    (total, value, i) => total + Math.max(0, box[i]! - value, value - box[i + 3]!) ** 2,
    0,
  )
  return distance < light.range ** 2
}
