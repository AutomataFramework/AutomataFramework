import type { ShaderContext } from '@automataframework/core/render'
import { If, Loop, int, mix, smoothstep, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { recordAt, type Records, type Scalar, type Triple } from '../records.ts'

function cube(read: Records, start: Scalar, size: Scalar, ray: Triple, rough: Scalar) {
  const absolute = ray.abs()
  const x = absolute.x.greaterThanEqual(absolute.y.max(absolute.z))
  const y = absolute.y.greaterThanEqual(absolute.z)
  const major = x.select(ray.x, y.select(ray.y, ray.z))
  const face = x.select(0, y.select(2, 4)).add(major.lessThan(0).select(1, 0))
  const uv = x.select(ray.zy, y.select(ray.xz, ray.xy)).div(major.abs().max(0.000001)).mul(0.5).add(0.5)
  const stride = size.mul(size).mul(4).sub(1).div(3).round()
  const first = start.add(face.mul(stride))
  const mip = rough.mul(size.log2()).toVar()
  function level(index: Scalar) {
    const side = size.div(index.exp2()).round().max(1)
    const base = first.add(size.mul(size).sub(side.mul(side)).mul(4).div(3).round())
    const point = uv.mul(side).sub(0.5).max(0).min(side.sub(1)).toVar()
    const low = point.floor()
    const high = low.add(1).min(side.sub(1))
    const row = (v: Scalar) => {
      const address = base.add(v.mul(side))
      return mix(read(int(address.add(low.x))).rgb, read(int(address.add(high.x))).rgb, point.x.fract())
    }
    return mix(row(low.y), row(high.y), point.y.fract())
  }
  return mix(level(mip.floor()), level(mip.ceil()), mip.fract())
}

export function localReflection({ input, choice }: ShaderContext) {
  if (!choice.features.includes('LOCAL_PROBES')) return
  const read = recordAt(input('reflectionCubes') as TextureNode)
  return (world: Triple, ray: Triple, rough: Scalar, sky: Triple) => {
    const light = sky.toVar()
    const gloss = smoothstep(0.35, 0.6, rough).oneMinus()
    Loop(int(read(int(0)).x), ({ i }) => {
      const centre = read(i.mul(2).add(1)).toVar()
      const box = read(i.mul(2).add(2)).toVar()
      const point = world.sub(centre.xyz).toVar()
      const edge = point.abs().div(box.xyz)
      const inside = edge.x.max(edge.y).max(edge.z).oneMinus()
      If(inside.greaterThan(0).and(rough.lessThan(0.6)), () => {
        const far = box.xyz.sub(point.mul(ray.sign())).div(ray.abs().max(vec3(0.000001)))
        const exit = far.x.min(far.y).min(far.z)
        const direction = box.w
          .greaterThan(0)
          .select(point.add(ray.mul(exit)), ray)
          .toVar()
        const sample = cube(read, centre.w, box.w.abs(), direction, rough)
        light.assign(mix(light, sample, smoothstep(0, 0.1, inside).mul(gloss)))
      })
    })
    return light
  }
}
