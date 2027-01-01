import { Fn, Loop, float, int, mix, vec2 } from 'three/tsl'
import type { Pair, Scalar, Triple } from '../../shared/records.ts'

export function parallaxSteps(viewTS: Triple, scale: Scalar, steps: Scalar) {
  const slope = viewTS.xy.div(viewTS.z.abs().max(0.08))
  return slope
    .mul(steps.greaterThan(0).select(scale.max(0), 0))
    .negate()
    .div(steps.max(1))
}

// Heights run from the bottom (black) to the face (white). Interpolate the first crossing.
export function parallaxOffset(viewTS: Triple, scale: Scalar, steps: Scalar, height: (offset: Pair) => Scalar) {
  return Fn(() => {
    const count = steps.floor().clamp(0, 64).toVar()
    const stride = parallaxSteps(viewTS, scale, count).toVar()
    const depth = float(1).div(count.max(1))
    const gap = height(vec2(0)).oneMinus().toVar()
    const offset = vec2(0).toVar()
    Loop({ start: int(0), end: int(count) }, ({ i }) => {
      const next = float(i.add(1))
      const sample = stride.mul(next).toVar()
      const after = height(sample).oneMinus().sub(depth.mul(next)).toVar()
      const fraction = gap.div(gap.sub(after).max(0.00001)).clamp(0, 1)
      const hit = mix(sample.sub(stride), sample, fraction)
      offset.assign(gap.greaterThan(0).select(after.greaterThan(0).select(sample, hit), offset))
      gap.assign(gap.greaterThan(0).select(after, gap))
    })
    return offset
  })()
}
