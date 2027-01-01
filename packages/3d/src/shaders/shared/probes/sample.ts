import type { ShaderContext } from '@automataframework/core/render'
import { If, Loop, float, int, mix, smoothstep, vec2, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { recordAt, type Records, type Scalar, type Triple } from '../records.ts'

function project(ray: Triple) {
  const absolute = ray.abs()
  const x = absolute.x.greaterThanEqual(absolute.y.max(absolute.z))
  const y = absolute.y.greaterThanEqual(absolute.z)
  const major = x.select(ray.x, y.select(ray.y, ray.z))
  const face = x.select(0, y.select(2, 4)).add(major.lessThan(0).select(1, 0))
  const uv = x.select(ray.zy, y.select(ray.xz, ray.xy)).div(major.abs().max(0.000001)).mul(0.5).add(0.5)
  return { face, uv, x, y, sign: major.lessThan(0).select(-1, 1) }
}

function cube(read: Records, start: Scalar, size: Scalar, ray: Triple, rough: Scalar) {
  const { face, uv, x, y, sign } = project(ray)
  const stride = size.mul(size).mul(4).sub(1).div(3).round()
  const mip = rough.mul(size.log2()).toVar()
  function level(index: Scalar) {
    const side = size.div(index.exp2()).round().max(1)
    const base = start.add(size.mul(size).sub(side.mul(side)).mul(4).div(3).round())
    const point = uv.mul(side).sub(0.5).toVar()
    const low = point.floor()
    const result = vec3(0).toVar()
    // At a vertex the fourth tap is missing. Split its weight among the three meeting faces.
    const overflow = point
      .negate()
      .max(point.sub(side.sub(1)))
      .max(0)
    const share = overflow.x.mul(overflow.y).div(3)
    Loop(4, ({ i }) => {
      const tap = low.add(vec2(float(i.mod(2)), float(i.div(2)))).toVar()
      const outsideU = tap.x.lessThan(0).or(tap.x.greaterThanEqual(side))
      const outsideV = tap.y.lessThan(0).or(tap.y.greaterThanEqual(side))
      If(outsideU.and(outsideV).not(), () => {
        const address = face.mul(stride).add(tap.y.mul(side)).add(tap.x).toVar()
        If(outsideU.or(outsideV), () => {
          const plane = tap.add(0.5).mul(2).div(side).sub(1)
          const direction = x.select(vec3(sign, plane.yx), y.select(vec3(plane.x, sign, plane.y), vec3(plane, sign)))
          const adjacent = project(direction)
          const texel = adjacent.uv.mul(side).floor().max(0).min(side.sub(1))
          address.assign(adjacent.face.mul(stride).add(texel.y.mul(side)).add(texel.x))
        })
        const weight = tap.sub(point).abs().oneMinus()
        result.addAssign(read(int(base.add(address))).rgb.mul(weight.x.mul(weight.y).add(share)))
      })
    })
    return result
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
