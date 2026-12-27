import { Fn, If, cross, dot, length, normalize, vec2 } from 'three/tsl'
import { bandLimit } from './band-limit.ts'
import type { Pair, Scalar, Triple } from '../shared/records.ts'

export const bumpNormal = (height: (uv: Pair) => Scalar, period: number | Scalar) =>
  Fn(([normal, tangent, uv, footprint, strength]: [Triple, Triple, Pair, Scalar, Scalar]) => {
    const axis = tangent.sub(normal.mul(dot(tangent, normal))).toVar()
    const gain = strength.mul(bandLimit(footprint, period))
    const slope = (offset: Pair) => height(uv.add(offset)).sub(height(uv.sub(offset)))
    const result = normal.toVar()
    If(gain.notEqual(0).and(length(axis).greaterThanEqual(0.001)), () => {
      const along = normalize(axis)
      const step = vec2(footprint.mul(0.65).max(0.008), 0)
      const shift = along.mul(slope(step)).add(cross(normal, along).mul(slope(step.yx)))
      result.assign(normalize(normal.sub(shift.mul(gain).mul(0.38))))
    })
    return result
  })
