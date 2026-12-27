import { dot, vec3, vec4 } from 'three/tsl'
import type { Row, Scalar, Triple } from '../shared/records.ts'

// Four colour attachments must suffice on WebGL2. Each half float holds an exact
// integer through 2048. Keep the normal bytes and split six bits of sun per channel
// between their high bits and the last component, whose zero still means unlit.
export function packLight(normal: Triple, rough: Scalar, direct: Triple, colour: Triple) {
  const bytes = normal.mul(0.5).add(0.5).clamp(0, 1).mul(255).round()
  const share = direct
    .div(colour.max(vec3(0.000001)))
    .clamp(0, 1)
    .mul(63)
    .round()
  const low = dot(share.mod(8), vec3(1, 8, 64))
  return vec4(bytes.add(share.div(8).floor().mul(256)), rough.greaterThan(0).select(low.add(1), 0))
}

export function sunShare(surface: Row) {
  const low = surface.w
    .sub(1)
    .div(vec3(1, 8, 64))
    .floor()
    .mod(8)
  return surface.xyz.div(256).floor().mul(8).add(low).div(63)
}
