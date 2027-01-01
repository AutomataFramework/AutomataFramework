import { dot, smoothstep, vec2 } from 'three/tsl'
import type { Pair, Row, Scalar } from '../shaders/shared/records.ts'

export function halo(uv: Pair, lamp: Row, size: Pair, depth: (point: Pair) => Scalar) {
  const delta = uv.sub(lamp.xy).div(size)
  const glow = smoothstep(0, 1, dot(delta, delta).sqrt()).oneMinus()
  const sample = (x: number, y: number) => {
    const point = lamp.xy.add(size.mul(vec2(x, y)).mul(0.12))
    return smoothstep(-0.00002, 0.00002, depth(point).sub(lamp.z))
  }
  const visible = sample(0, 0).add(sample(-1, 0)).add(sample(1, 0)).add(sample(0, -1)).add(sample(0, 1))
  return glow.mul(glow).mul(visible.mul(0.2))
}
