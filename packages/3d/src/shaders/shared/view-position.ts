import { Fn, element, transpose, cross, dot, normalize } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Pair, Row, Scalar, Triple } from './records.ts'

type Lens = { projection: Node<'mat4'>; eye: Triple }
export function parallelBack(projection: Lens['projection']) {
  const depth = element(transpose(projection) as never, 2) as unknown as Row
  return normalize(depth.xyz).negate()
}
export function parallelEye(film: Lens, point: Triple) {
  const back = parallelBack(film.projection)
  return point.add(back.mul(dot(film.eye.sub(point), back)))
}
// Intersect the pixel ray with the depth plane without inverting the projection.
export const worldPosition = (film: Lens, uv: Pair, z: Scalar) =>
  Fn(() => {
    const projection = transpose(film.projection)
    const row = (index: number) => element(projection as never, index) as unknown as Row
    const x = row(0).sub(row(3).mul(uv.x.mul(2).sub(1)))
    const y = row(1).sub(row(3).mul(uv.y.mul(-2).add(1)))
    const depth = row(2).sub(row(3).mul(z))
    const ray = cross(x.xyz, y.xyz)
    return cross(y.xyz, depth.xyz)
      .mul(x.w)
      .add(cross(depth.xyz, x.xyz).mul(y.w))
      .add(ray.mul(depth.w))
      .negate()
      .div(dot(ray, depth.xyz))
  })()
