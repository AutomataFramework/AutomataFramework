import { Fn, dot, float, normalize, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/** How bright a side is in the plain look. `light` is the way to the sun and the ambient share, `surface` the sun and the glow. */
export const retroLight = Fn(([normal, light, surface]: [Node<'vec3'>, Node<'vec4'>, Node<'vec2'>]) => {
  const sun = surface.x.mul(dot(normal, light.xyz).max(0))
  return light.w.add(light.w.oneMinus().mul(sun)).max(surface.y)
})

/** The fixed light of a built scene that has no look: some from the sky and most from one side. */
export const studioLight = Fn(([normal]: [Node<'vec3'>]) => {
  const side = dot(normal, normalize(vec3(-0.5, 0.8, 0.6))).max(0)
  return float(0.45).add(normal.y.mul(0.14)).add(side.mul(0.41))
})

export const unitNormal = (axis: Node<'vec3'>) =>
  dot(axis, axis)
    .greaterThan(0)
    .select(axis, vec3(0, 0, 1))
    .normalize()
