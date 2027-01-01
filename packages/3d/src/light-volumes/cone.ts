import { atan, dot } from 'three/tsl'
import type { Scalar, Triple } from '../shaders/shared/records.ts'

// Integral of inverse squared distance along the clipped ray, with a finite emitter at the apex.
export function cone(origin: Triple, direction: Triple, near: Scalar, far: Scalar, radius: Scalar) {
  const centre = dot(origin, direction).negate()
  const offset = origin.add(direction.mul(centre))
  const width = dot(offset, offset).add(radius.mul(radius).mul(0.04)).max(1e-8).sqrt()
  const angle = (distance: Scalar) => atan(distance.sub(centre).div(width))
  return angle(far).sub(angle(near)).mul(radius).div(width)
}
