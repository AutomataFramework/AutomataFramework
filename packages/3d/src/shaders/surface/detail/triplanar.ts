import { dot, vec3, vec4 } from 'three/tsl'
import type { Pair, Row, Triple } from '../../shared/records.ts'

export function triplanar(point: Triple, normal: Triple, sample: (plane: Pair) => Row, normalMap = false) {
  const square = normal.mul(normal)
  const weights = square.mul(square)
  const total = dot(weights, vec3(1))
  const blend = total.greaterThan(0.00001).select(weights.div(total.max(0.00001)), vec3(0, 0, 1))
  const x = sample(point.zy),
    y = sample(point.xz),
    z = sample(point.xy)
  const combine = (a: Row, b: Row, c: Row) => a.mul(blend.x).add(b.mul(blend.y)).add(c.mul(blend.z))
  if (!normalMap) return combine(x, y, z)
  // Lift each plane's slopes into world coordinates before projecting onto the surface tangent plane.
  const slope = combine(vec4(0, x.y, x.x, x.z), vec4(y.x, 0, y.y, y.z), vec4(z.xy, 0, z.z))
  return vec4(slope.xyz.sub(normal.mul(dot(slope.xyz, normal))), slope.w)
}
