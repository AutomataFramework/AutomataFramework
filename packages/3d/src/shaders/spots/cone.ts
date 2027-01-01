import { dot, length, smoothstep, step } from 'three/tsl'
import type { Row, Triple } from '../shared/records.ts'

export function coneStrength(cone: Row, direction: Triple) {
  const magnitude = length(cone.xyz).toVar()
  const inner = magnitude.sub(2)
  const outer = cone.w
  const cosine = dot(direction, cone.xyz).negate().div(magnitude.max(0.00001))
  const graded = smoothstep(outer, inner.max(outer.add(0.000001)), cosine)
  const strength = inner.lessThanEqual(outer.add(0.000001)).select(step(outer, cosine), graded)
  return magnitude.greaterThan(0).select(strength, 1)
}
