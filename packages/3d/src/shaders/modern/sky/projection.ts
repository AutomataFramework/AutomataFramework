import { atan, float, normalize, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { Pair, Row, Triple } from '../../shared/records.ts'

export function viewDirection(uv: Pair) {
  const angle = uv.x.mul(2 * Math.PI)
  const height = uv.y.mul(2).sub(1)
  const horizontal = height.pow2().oneMinus().max(0).sqrt()
  return vec3(angle.sin().mul(horizontal), height, angle.cos().mul(horizontal))
}

export function sampleView(view: TextureNode, ray: Triple): Row {
  const vertical = ray.z.abs().add(ray.x.abs()).lessThan(1e-6)
  const azimuth = atan(ray.x, vertical.select(1, ray.z))
    .div(2 * Math.PI)
    .fract()
  return texture(view, vec2(azimuth, ray.y.mul(0.5).add(0.5))).level(float(0))
}

// Pack six faces into one image so the upload only needs texture copies.
export function faces(uv: Pair, shade: (ray: Triple) => Row) {
  const tile = uv.mul(vec2(3, 2))
  const face = tile.x.floor().add(tile.y.floor().mul(3))
  const { x, y } = tile.fract().mul(2).sub(1)
  const side = face.mod(2).equal(0).select(1, -1)
  const right = vec3(side, y.negate(), x.mul(side).negate())
  const top = vec3(x, side, y.mul(side))
  const front = vec3(x.mul(side), y.negate(), side)
  const ray = face.lessThan(2).select(right, face.lessThan(4).select(top, front))
  return vec4(shade(normalize(ray)).rgb.max(0).sqrt().mul(0.5), 1)
}
