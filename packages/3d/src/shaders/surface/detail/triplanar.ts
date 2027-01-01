import { dot, vec3 } from 'three/tsl'
import type { Pair, Row, Triple } from '../../shared/records.ts'

export function triplanar(point: Triple, normal: Triple, sample: (plane: Pair) => Row) {
  const square = normal.mul(normal)
  const weights = square.mul(square)
  const total = dot(weights, vec3(1))
  const blend = total.greaterThan(0.00001).select(weights.div(total.max(0.00001)), vec3(0, 0, 1))
  return sample(point.zy).mul(blend.x).add(sample(point.xz).mul(blend.y)).add(sample(point.xy).mul(blend.z))
}
