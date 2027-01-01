import { dot, mix, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Scalar, Triple } from '../../shared/records.ts'

export function bentSpecularVisibility(sky: Triple, ray: Triple, roughness: Scalar): Scalar {
  const access = sky.x.clamp(0, 1)
  const encoded = sky.yz.clamp(-1, 1)
  const z = encoded.x.abs().add(encoded.y.abs()).oneMinus()
  const signs = vec2(encoded.x.greaterThanEqual(0).select(1, -1), encoded.y.greaterThanEqual(0).select(1, -1))
  const bent = vec3(encoded.sub(signs.mul(z.negate().max(0))), z)
  const magnitude = dot(bent, bent).mul(dot(ray, ray))
  const separation = dot(bent, ray).div(magnitude.max(0.000001).sqrt()).clamp(-1, 1).acos()
  // Sky samples cover equal solid angles. Round the cap boundary over the reflection cone.
  const aperture = access.oneMinus().acos()
  const spread = roughness.clamp(0.04, 1).pow2().atan()
  const overlap = smoothstep(aperture.sub(spread), aperture.add(spread), separation).oneMinus()
  const visible = overlap.mul(access.div(spread.cos().oneMinus().max(0.000001)).min(1))
  return magnitude
    .greaterThan(0)
    .and(dot(encoded, encoded).greaterThan(0))
    .select(mix(access, visible, access.oneMinus()), access)
}
