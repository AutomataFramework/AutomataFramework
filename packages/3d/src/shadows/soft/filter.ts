import { Loop, float, ivec2, textureLoad, vec2 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import type { SunFilter } from '../../shaders/shared/shadows/filter.ts'
import { attachment } from '../../geometry/attachment.ts'
import { shadowSource as baseSource } from '../../render-graph/shadows/atlas.ts'

// Sun depth is linear. Use the mean separation in texels, without dividing by blocker depth.
const blockerFilter: SunFilter = (shadow, size, origin, uv, reference, width) => {
  const centre = uv.mul(size).toVar()
  const span = float(width)
  const count = float(0).toVar()
  const separation = float(0).toVar()
  const visible = float(0).toVar()
  const taps = width.mul(width)
  function sample(radius: Scalar, collect: boolean) {
    Loop(taps, ({ i }) => {
      const cell = vec2(float(i.mod(width)), float(i.div(width)))
      const offset = cell.add(0.5).div(span).sub(0.5).mul(radius)
      const pixel = centre
        .add(offset)
        .floor()
        .clamp(vec2(0), vec2(size.sub(1)))
      const depth = textureLoad(shadow, ivec2(origin.add(pixel))).r
      if (collect) {
        count.addAssign(depth.lessThan(reference).select(1, 0))
        separation.addAssign(reference.sub(depth).max(0))
      } else visible.addAssign(depth.greaterThanEqual(reference).select(1, 0))
    })
  }
  sample(span.mul(2), true)
  sample(filterSpan(separation, count, size).toVar(), false)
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
