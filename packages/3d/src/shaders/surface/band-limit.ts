import { Fn, dFdx, dFdy, float, ivec2, length, mix, smoothstep, uint, uvec2, vec2 } from 'three/tsl'
import type { Pair, Scalar } from '../shared/records.ts'

export const footprintOf = (uv: Pair) => length(dFdx(uv)).max(length(dFdy(uv)))
export const bandLimit = (footprint: Scalar, period: Scalar | number) =>
  smoothstep(0, 1, float(1.6).sub(footprint.mul(3.2).div(period)))

export const hashCell = Fn(([cell]: [Pair]) => {
  const point = uvec2(ivec2(cell)).toVar()
  const bits = point.x
    .mul(uint(1597334677))
    .add(point.y.mul(uint(3812015801)))
    .toVar()
  const hash = bits
    .bitXor(bits.shiftRight(uint(16)))
    .mul(uint(2246822519))
    .toVar()
  return float(hash.bitXor(hash.shiftRight(uint(13))).bitAnd(uint(65535))).div(65535)
})
export const noiseAt = Fn(([point]: [Pair]) => {
  const cell = point.floor().toVar()
  const blend = smoothstep(vec2(0), vec2(1), point.fract()).toVar()
  const row = (y: number) => mix(hashCell(cell.add(vec2(0, y))), hashCell(cell.add(vec2(1, y))), blend.x)
  return mix(row(0), row(1), blend.y)
})
