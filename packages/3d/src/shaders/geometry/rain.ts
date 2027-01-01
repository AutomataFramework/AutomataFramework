import { Fn, attribute, smoothstep, varying, vec3, vec4 } from 'three/tsl'
import { clipTransform } from '../shared/slots.ts'
import type { Row, Rows, Scalar } from '../shared/records.ts'

export const rainPosition = Fn(([seed, eye, tip]: [Row, Row, Scalar]) => {
  const ground = eye.xz.add(seed.xz.sub(eye.xz.div(18)).fract().sub(0.5).mul(18))
  const phase = seed.y.sub(eye.y.div(10)).sub(eye.w.mul(seed.w.mul(0.21).add(0.858)))
  const height = eye.y.add(phase.fract().sub(0.5).mul(10))
  return vec3(ground.x, height.add(tip.mul(0.15)), ground.y)
})
export const rainOpacity = (tip: Scalar, depth: Scalar) =>
  tip
    .mul(-0.23)
    .add(0.32)
    .mul(smoothstep(0.45, 1.6, depth))

export function rainVertex(draw: Rows, eye: Row) {
  const corner = attribute<'vec3'>('position', 'vec3').xy.mul(0.5)
  const tip = corner.y.add(0.5)
  const world = rainPosition(attribute<'vec4'>('tint', 'vec4'), eye, tip)
  const clip = clipTransform(draw).mul(vec4(world, 1))
  const position = clip.add(vec4(corner.x.mul(0.003).mul(clip.w), 0, 0, 0))
  return { position, opacity: varying(rainOpacity(tip, clip.w)), place: varying(world) }
}
