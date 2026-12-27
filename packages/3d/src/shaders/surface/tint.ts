import { Fn, If, cross, dot, float, length, mix, normalize, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { bandLimit, footprintOf, noiseAt } from './band-limit.ts'
import { bumpNormal } from './bump.ts'
import type { Pair, Row, Rows, Scalar, Triple } from '../shared/records.ts'
import { mapRows } from '../shared/layout.ts'

export const tintedColour = (base: Triple, texel: Row, tintMask: Scalar) =>
  mix(texel.rgb, base.mul(texel.rgb), tintMask.greaterThan(0).select(texel.a, 1))

export const wornColour = Fn(([colour, uv, footprint, wear]: [Triple, Pair, Scalar, Scalar]) => {
  const octave = (frequency: number) => mix(0.5, noiseAt(uv.mul(frequency)), bandLimit(footprint, 1 / frequency))
  const grime = octave(1.65).mul(0.65).add(octave(6).mul(0.35))
  const dirt = wear.mul(float(0.52).sub(grime)).mul(0.47)
  return colour.mul(dirt.oneMinus()).sub(vec3(0.03, 0.01, 0).mul(wear))
})

export function mappedSurface(input: ShaderContext['input'], draw: Rows, uv: Pair, axis: Triple, tangent: Triple) {
  const surface = draw(mapRows.surface.index)
  const detail = draw(mapRows.detail.index)
  const repeat = surface.xy
  const at = uv.mul(repeat)
  const footprint = footprintOf(uv)
  const picture = input('picture') as TextureNode
  const bumps = input('bumps') as TextureNode
  const roughness = input('roughnessMap') as TextureNode
  const strength = detail.w
  const height = (point: Pair) => dot(picture.sample(point.mul(repeat)).rgb, vec3(0.2126, 0.7152, 0.0722))
  const normal = Fn(() => {
    const result = axis.toVar()
    If(detail.x.greaterThan(0), () => {
      const along = tangent.sub(axis.mul(dot(tangent, axis))).toVar()
      const bump = bumps.sample(at).xyz.mul(255).sub(128).div(127).toVar()
      If(length(along).greaterThanEqual(0.001), () => {
        const unit = normalize(along)
        const shift = unit.mul(bump.x).add(cross(axis, unit).mul(bump.y))
        result.assign(normalize(axis.mul(bump.z).add(shift.mul(strength))))
      })
    })
      .ElseIf(detail.y.greaterThan(0), () => {
        result.assign(bumpNormal(height, detail.y)(axis, tangent, uv, footprint, strength))
      })
      .Else(() => {
        result.assign(bumpNormal((point) => noiseAt(point.mul(11)), 0.18)(axis, tangent, uv, footprint, strength))
      })
    return result
  })
  return {
    enabled: surface.x.greaterThan(0),
    normal,
    colour: (base: Triple) => wornColour(tintedColour(base, picture.sample(at), surface.z), uv, footprint, surface.w),
    rough: roughness
      .sample(at)
      .g.mul(detail.z)
      .add(surface.w.equal(2).select(0.2, surface.w.mul(0.09)))
      .min(1),
  }
}
