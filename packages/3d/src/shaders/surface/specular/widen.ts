import { dFdx, dFdy, dot, mix } from 'three/tsl'
import type { Scalar, Triple } from '../../shared/records.ts'

export function widenSpecular(roughness: Scalar, normal: Triple): Scalar {
  const horizontal = dFdx(normal)
  const vertical = dFdy(normal)
  const variance = dot(horizontal, horizontal).add(dot(vertical, vertical)).mul(2).min(0.18)
  return roughness.clamp(0.04, 1).pow2().add(variance).min(1).sqrt()
}

export function specularFootprint(roughness: Scalar, normal: Triple, axis: Triple) {
  const rough = widenSpecular(roughness, normal).toVar()
  // The fraction of lobe variance contributed by unresolved detail tends to zero on a flat face.
  const weight = roughness.clamp(0.04, 1).pow2().div(rough.pow2()).oneMinus().clamp(0, 1)
  const average = mix(normal, axis, weight)
  const lengthSquared = dot(average, average)
  const direction = average.div(lengthSquared.max(0.000001).sqrt())
  return { rough, weight, direction: lengthSquared.greaterThan(0.000001).select(direction, normal) }
}
