import type { PointLight } from '../../look-engine/surface/settings.ts'
import { sceneVertex, type Command3D } from '../vertices/vertices.ts'
// Cull static geometry outside a local shadow volume. Skinned bounds move each frame.
const bounds = Symbol('bounds')
export function intersects3D({ atlas, vertices }: Command3D, light: PointLight) {
  if (!atlas) return true
  let box = (vertices as { [bounds]?: number[] })[bounds]
  if (!box) {
    box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let i = 0; i < vertices.length; i += sceneVertex.stride)
      for (let axis = 0; axis < 3; axis++) {
        const coordinate = vertices[i + sceneVertex.position + axis]!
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
