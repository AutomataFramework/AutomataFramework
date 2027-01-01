import { Loop, cos, dot, float, ivec2, mix, screenCoordinate, sin, textureLoad, vec2 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import type { SunFilter } from '../../shaders/shared/shadows/filter.ts'
import { attachment } from '../../geometry/attachment.ts'
import { shadowSource as baseSource } from '../../render-graph/shadows/atlas.ts'

// Sun depth is linear. Use the mean separation in texels, without dividing by blocker depth.
const blockerFilter: SunFilter = (shadow, size, origin, uv, reference, width, gradient) => {
  const centre = uv.mul(size).sub(0.5).toVar()
  const slope = gradient.clamp(-2, 2).div(size).toVar()
  const count = float(0).toVar()
  const separation = float(0).toVar()
  const visible = float(0).toVar()
  const taps = width.mul(width)
  const seed = dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)).fract()
  const rotation = seed
    .mul(52.9829189)
    .fract()
    .mul(Math.PI / 8)
    .toVar()
  const limit = vec2(size.sub(1))
  function difference(pixel: import('three/webgpu').Node<'vec2'>) {
    const place = pixel.clamp(vec2(0), limit)
    const depth = textureLoad(shadow, ivec2(origin.add(place))).r
    return reference.add(dot(place.sub(centre), slope)).sub(depth)
  }
  function sample(radius: Scalar, collect: boolean) {
    Loop(taps, ({ i }) => {
      const angle = float(i).mul(2.39996323).add(rotation)
      const distance = float(i).add(0.5).div(float(taps)).sqrt().mul(radius)
      const pixel = centre.add(vec2(cos(angle), sin(angle)).mul(distance)).toVar()
      if (collect) {
        const delta = difference(pixel.round()).toVar()
        count.addAssign(delta.greaterThan(0).select(1, 0))
        separation.addAssign(delta.max(0))
      } else {
        // Interpolate comparisons, never the depths across a silhouette.
        const base = pixel.floor()
        const part = pixel.fract()
        const tap = (x: number, y: number) =>
          difference(base.add(vec2(x, y)))
            .lessThanEqual(0)
            .select(1, 0)
        const row = (y: number) => mix(tap(0, y), tap(1, y), part.x)
        visible.addAssign(mix(row(0), row(1), part.y))
      }
    })
  }
  sample(float(12), true)
  sample(filterSpan(separation, count, size).mul(0.5).toVar(), false)
  return visible.div(float(taps).max(1))
}

type Scalar = import('three/webgpu').Node<'float'>
export function filterSpan(separation: Scalar, count: Scalar, size: Scalar) {
  return separation.div(count.max(1)).mul(size).mul(0.24).add(1).clamp(1, 24)
}

const variants = attachment<ShaderSource, ShaderSource>()
export function shadowSource(source: ShaderSource, flags: readonly string[]): ShaderSource {
  if (!flags.includes('SOFT_SUN')) return baseSource(source, flags)
  const cached = variants.get(source)
  if (cached) return cached
  const variant: ShaderSource = {
    ...source,
    get inputs() {
      return source.inputs
    },
    name: source.name + ' soft sun',
    build(context) {
      const scoped = { ...context, sunFilter: blockerFilter }
      return source.build(scoped)
    },
  }
  variants.set(source, variant)
  return variant
}
