import { Fn, If, cross, dot, float, length, mix, normalize, vec3 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderContext } from '@automataframework/core/render'
import { bandLimit, footprintOf, noiseAt } from './band-limit.ts'
import { bumpNormal } from './bump.ts'
import type { Pair, Row, Rows, Scalar, Triple } from '../shared/records.ts'
import { mapRows } from '../shared/layout.ts'

export const tintedColour = (base: Triple, texel: Row, tintMask: Scalar) =>
  mix(texel.rgb, base.mul(texel.rgb), tintMask.greaterThan(0).select(texel.a, 1))

const weathering = (stain: Triple) =>
  Fn(([colour, uv, footprint, wear]: [Triple, Pair, Scalar, Scalar]) => {
    const octave = (frequency: number) => mix(0.5, noiseAt(uv.mul(frequency)), bandLimit(footprint, 1 / frequency))
    const grime = octave(1.65).mul(0.65).add(octave(6).mul(0.35))
    const dirt = wear.mul(float(0.52).sub(grime)).mul(0.47)
    return colour.mul(dirt.oneMinus()).sub(stain.mul(wear))
  })

export const wornColour = weathering(vec3(0.03, 0.01, 0))
// The stain is authored in sRGB. Both nonzero components are in its linear segment.
export const wornLinearColour = weathering(vec3(0.03 / 12.92, 0.01 / 12.92, 0))

export function mappedSurface(
  input: ShaderContext['input'],
  draw: Rows,
  uv: Pair,
  axis: Triple,
  tangent: Triple,
  physical?: { point: Triple; bitangentSign: Scalar },
  read?: (map: TextureNode, point: Pair) => Row,
  mappedNormal?: (map: TextureNode, strength: Scalar) => Triple,
) {
  const surface = draw(mapRows.surface.index)
  const detail = draw(mapRows.detail.index)
  const tiled = read ? uv : uv.mul(surface.xy)
  const sample = read ?? ((map: TextureNode, point: Pair): Row => map.sample(point))
  const footprint = footprintOf(uv)
  const picture = input('picture') as TextureNode
  const bumps = input('bumps') as TextureNode
  const roughness = input('roughnessMap') as TextureNode
  const height = (at: Pair) => dot(sample(picture, read ? at : at.mul(surface.xy)).rgb, vec3(0.2126, 0.7152, 0.0722))
  const normal = Fn(() => {
    const result = axis.toVar()
    If(detail.x.greaterThan(0), () => {
      if (mappedNormal) result.assign(mappedNormal(bumps, detail.w))
      else {
        const along = tangent.sub(axis.mul(dot(tangent, axis))).toVar()
        const bump = sample(bumps, tiled).xyz.mul(255).sub(128).div(127).toVar()
        If(length(along).greaterThanEqual(0.001), () => {
          const unit = normalize(along)
          const vertical = physical ? bump.y.mul(physical.bitangentSign) : bump.y
          const shift = unit.mul(bump.x).add(cross(axis, unit).mul(vertical))
          result.assign(normalize(axis.mul(bump.z).add(shift.mul(detail.w))))
        })
      }
    })
      .ElseIf(detail.y.greaterThan(0), () => {
        result.assign(bumpNormal(height, detail.y)(axis, tangent, uv, footprint, detail.w))
      })
      .Else(() => {
        result.assign(bumpNormal((point) => noiseAt(point.mul(11)), 0.18)(axis, tangent, uv, footprint, detail.w))
      })
    return result
  })
  // Project weathering in metres across adjoining surfaces with different UV origins.
  const world = physical?.point
  const grime = world
    ? axis.y.abs().greaterThan(0.5).select(world.xz, axis.x.abs().greaterThan(0.5).select(world.zy, world.xy))
    : uv
  const rough = sample(roughness, tiled).g.mul(detail.z)
  return {
    enabled: surface.x.greaterThan(0),
    normal,
    colour: (base: Triple) => {
      const texel = sample(picture, tiled)
      if (!physical) return wornColour(tintedColour(base, texel, surface.z), uv, footprint, surface.w)
      // Masked pictures are tinted before filtering and stored with sRGB precision.
      const rgb = texel.rgb
      const linear = rgb.lessThanEqual(0.04045).select(rgb.div(12.92), rgb.add(0.055).div(1.055).pow(2.4))
      const pigment = surface.z.greaterThan(0).select(linear, base.mul(rgb))
      return wornLinearColour(pigment, grime, footprintOf(grime), surface.w)
    },
    rough: rough.add(surface.w.equal(2).select(0.2, surface.w.mul(0.09))).min(1),
  }
}
