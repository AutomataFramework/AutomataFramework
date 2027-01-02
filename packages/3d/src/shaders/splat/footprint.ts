import { bayerThreshold } from '@automataframework/core/render'
import { Discard, vec4, screenCoordinate, Fn, dot, float, mix, smoothstep, vec2 } from 'three/tsl'
import type { levelMask } from '../shared/splat-rows.ts'
import type { Row, Pair, Scalar } from '../shared/records.ts'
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
export function splatColour(
  local: Pair,
  opacity: Scalar,
  filter: Pair,
  { incoming, share }: ReturnType<typeof levelMask>,
  sorted?: boolean,
  disk = false,
) {
  const coverage = disk ? opacity.mul(filter.x) : filteredCoverage(local, opacity).mul(filter.x).mul(filter.y)
  const alpha = sorted ? coverage.mul(incoming.select(share, share.oneMinus())) : coverage
  const threshold = bayerThreshold(screenCoordinate.xy)
  if (!sorted) Discard(incoming.select(threshold.greaterThanEqual(share), threshold.lessThan(share)))
  if (disk) Discard(dot(local, local).greaterThan(1))
  if (sorted) Discard(alpha.lessThan(1 / 255))
  else if (sorted === false) Discard(alpha.lessThanEqual(threshold))
  else if (disk) Discard(filter.x.lessThanEqual(threshold))
  else Discard(filteredCoverage(local, float(1)).lessThan(0.5).or(filter.x.lessThanEqual(threshold)))
  return (colour: Row, light = false) => {
    if (!sorted) return colour
    const weight = light ? alpha : alpha.mul(colour.a)
    return vec4(colour.rgb.mul(light ? colour.a : 1).mul(weight), weight)
  }
}
