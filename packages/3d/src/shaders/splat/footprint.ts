import { bayerThreshold } from '@automataframework/core/render'
import { screenCoordinate, Fn, dot, float, mix, smoothstep, uint, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { Row, Pair, Scalar, Triple } from '../shared/records.ts'
export const wedge = (a: Pair, b: Pair) => a.x.mul(b.y).sub(a.y.mul(b.x))
export const filteredRadius = Fn(([major, minor, settings]: [Pair, Pair, Row]) => {
  const aspect = vec2(settings.z.div(settings.y), 1)
  const square = (slope: Pair) => dot(slope.mul(aspect), slope.mul(aspect))
  const facing = wedge(major, minor)
    .abs()
    .mul(aspect.x)
    .div(square(major).add(square(minor)).max(1e-12))
  const scale = mix(0.55, 1, smoothstep(0.06, 0.35, facing))
  return settings.x.abs().mul(settings.x.lessThan(0).select(scale, 1))
})
export const filteredCoverage = (local: Pair, opacity: Scalar) =>
  smoothstep(0.5, 1, dot(local, local)).oneMinus().mul(opacity)
export const keepSplat = (index: Node<'uint'>, ratio: Scalar) =>
  float(index.mul(uint(2654435761)).shiftRight(uint(8))).lessThan(ratio.mul(16777216))

/** Keep the existing filtered cutout until the solid and translucent passes split. */
export const splatCovers = (local: Pair, opacity: Scalar, filter: Triple) => {
  const threshold = bayerThreshold(screenCoordinate.xy)
  const coverage = filteredCoverage(local, float(1))
  const solid = coverage.greaterThanEqual(0.08).and(filter.x.greaterThan(threshold))
  const translucent = coverage.mul(opacity).mul(filter.x).mul(filter.y).greaterThanEqual(0.08)
  return filter.z.greaterThan(0.5).select(solid, translucent)
}
