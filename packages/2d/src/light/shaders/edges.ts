import { If, float, step } from 'three/tsl'
import type { Node } from 'three/webgpu'
type Scalar = Node<'float'>
type Point = Node<'vec2'>

export function cone(beam: Node<'vec4'>, offset: Point, distance: Scalar) {
  const cosine = beam.xy.dot(offset.div(distance.max(0.0001)))
  const fade = step(beam.z, cosine).toVar()
  If(beam.w.greaterThan(0), () => {
    const t = cosine.sub(beam.z).mul(beam.w).clamp(0, 1).toVar()
    fade.assign(t.mul(t).mul(t.mul(-2).add(3)))
  })
  return distance.lessThan(0.5).select(float(1), fade)
}
