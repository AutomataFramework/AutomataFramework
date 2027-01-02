import { Matrix4, type Texture } from 'three/webgpu'
import { float, If, ivec2, texture, textureLoad, textureSize, uniform, vec2, vec3, vec4 } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import type { Triple, Scalar } from '../../shaders/shared/records.ts'
import type { heightPicture } from '../../built-scene/height.ts'

export function ground(owner: RenderOwner, picture: ReturnType<typeof heightPicture>) {
  const { pixels, size, left, near, scaleX, scaleZ } = picture
  const map = owner.texture('sector heights', { width: size, height: size, format: 'rgba32float', use: ['read'] })
  map.write(pixels)
  const image = texture(map.texture)
  return {
    sample(point: Triple) {
      const pixel = point.xz.sub(vec2(left, near)).mul(vec2(scaleX, scaleZ))
      const inside = pixel.min(pixel.yx).x.greaterThanEqual(0).and(pixel.max(pixel.yx).x.lessThan(size))
      return inside.select(textureLoad(image, ivec2(pixel)).r, float(-1e20))
    },
    destroy: map.destroy,
  }
}

export function depthFloor(target: Texture) {
  const image = texture(target)
  const projection = uniform(new Matrix4()),
    inverse = uniform(new Matrix4())
  const valid = uniform(0)
  return {
    update(previous?: Float32Array) {
      valid.value = Number(!!previous)
      if (previous) inverse.value.copy(projection.value.fromArray(previous)).invert()
    },
    sample(point: Triple) {
      const clip = projection.mul(vec4(point, 1)).toVar()
      const uv = clip.xy.div(clip.w.max(0.001)).mul(vec2(0.5, -0.5)).add(0.5)
      const size = vec2(textureSize(image))
      const pixel = uv.mul(size).floor()
      function unproject(offset: number) {
        const texel = pixel.add(vec2(0, offset))
        const depth = textureLoad(image, ivec2(texel)).r
        const ndc = texel.add(0.5).div(size).sub(0.5).mul(vec2(2, -2))
        const hit = inverse.mul(vec4(ndc, depth, 1)).toVar()
        return { depth, world: hit.xyz.div(hit.w.max(0.00001)).toVar() }
      }
      // Reject vertical faces and depth discontinuities at the foot of a previous spark.
      const { depth, world: surface } = unproject(0)
      const tangent = unproject(2).world.sub(surface)
      const visible = valid
        .greaterThan(0)
        .and(clip.w.greaterThan(0))
        .and(uv.sub(0.5).abs().max(uv.yx.sub(0.5).abs()).x.lessThan(0.5))
      const behind = clip.z.greaterThanEqual(depth.mul(clip.w).sub(0.0001))
      return visible
        .and(behind)
        .and(depth.lessThan(1))
        .and(surface.distance(point).lessThan(0.6))
        .and(tangent.y.abs().lessThan(tangent.length().mul(0.1)))
        .and(tangent.length().lessThan(0.4))
        .select(surface.y.add(0.001), float(-1e20))
    },
  }
}

export type Floor = { sample(point: Triple): Scalar }
export function collide(floor: Floor, point: Triple, speed: Triple, bottom: Scalar, radius: Scalar, bounce: number) {
  const height = floor.sample(point.sub(vec3(0, radius, 0))).toVar()
  If(
    speed.y
      .lessThan(0)
      .and(bottom.add(0.02).greaterThanEqual(height))
      .and(point.y.lessThan(height.add(radius))),
    () => {
      point.y.assign(height.add(radius))
      speed.y.mulAssign(-bounce)
    },
  )
}
