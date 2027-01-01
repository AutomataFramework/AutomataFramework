import type { ShaderContext } from '@automataframework/core/render'
import { equirectUV, float, mix, vec2, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { Row, Scalar, Triple } from './records.ts'

function bilinear(cube: TextureNode, ray: Triple, mip: Scalar, highest: Scalar) {
  const level = mip.round().toVar()
  const half = highest.sub(level).add(2).exp2().toVar()
  const a = ray.abs()
  const x = a.x.greaterThanEqual(a.y.max(a.z))
  const z = a.z.greaterThan(a.x.max(a.y))
  const u = x.select(vec3(0, 0, 1), vec3(1, 0, 0))
  const v = x.or(z).select(vec3(0, 1, 0), vec3(0, 0, 1))
  const face = ray.div(a.x.max(a.y).max(a.z).max(0.000001)).mul(half).toVar()
  const f = vec2(face.dot(u), face.dot(v)).sub(0.5).fract().toVar()
  const start = face.sub(u.mul(f.x)).sub(v.mul(f.y)).toVar()
  const row = (p: Triple) => mix(cube.sample(p).level(level).rgb, cube.sample(p.add(u)).level(level).rgb, f.x)
  return mix(row(start), row(start.add(v)), f.y)
}

export function environmentSampler(input: ShaderContext['input'], flags: readonly string[]) {
  if (!flags.includes('IBL')) return
  const controls = input('probe') as Row
  const flat = flags.includes('PANORAMA')
  const picture = input(flat ? 'panorama' : 'irradiance') as TextureNode
  return (direction: Triple, rough: Scalar = float(1)) => {
    const { x, y, z } = direction
    const { x: c, y: s, z: strength, w: highest } = controls
    const ray = vec3(x.mul(c).sub(z.mul(s)), y, z.mul(c).add(x.mul(s))).toVar()
    if (flat) {
      const uv = equirectUV(ray.normalize())
      return picture
        .sample(vec2(uv.x, mix(uv.y, uv.y.oneMinus(), highest)))
        .level(float(0))
        .rgb.mul(strength)
    }
    const mip = highest.mul(rough).mul(float(2).sub(rough))
    const colour = flags.includes('MANUAL_PROBE')
      ? bilinear(picture, ray, mip, highest)
      : picture.sample(ray).level(mip).rgb
    return colour.mul(strength)
  }
}
