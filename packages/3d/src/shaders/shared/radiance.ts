import { vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { Triple, Scalar } from './records.ts'

export function radiance(sky: TextureNode, direction: Triple, level: Scalar) {
  // Cancel three's X reflection for uploaded cubes. The bake already uses native face order.
  const rgb = sky.sample(vec3(direction.x.negate(), direction.yz)).level(level).rgb
  return rgb.mul(rgb).mul(4)
}
