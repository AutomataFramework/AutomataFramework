import { radialShadow, type ShaderContext, type ShaderInput } from '@automataframework/core/render'
import { If, float, int, textureSize, vec2 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { radialLimit } from './lamps.ts'
import { rows, type Pair, type Row, type Scalar, type Triple } from './records.ts'

export const radialInputs: readonly ShaderInput[] = [
  { name: 'radialMap', type: 'depth', feature: 'RADIAL' },
  { name: 'radialSettings', type: 'vec4', length: radialLimit, feature: 'RADIAL' },
  { name: 'radialFilter', type: 'vec4', feature: 'RADIAL' },
  { name: 'cardPlane', type: 'f32', feature: 'RADIAL' },
] as const

export function radialLighting({ input, choice }: ShaderContext) {
  if (!choice.features.includes('RADIAL')) return
  const strip = input('radialMap') as TextureNode
  const settings = rows(input, 'radialSettings')
  const filter = input('radialFilter') as Row
  const plane = input('cardPlane') as Scalar
  return (tag: Pair, delta: Triple) => {
    const weight = float(1).toVar()
    If(tag.x.lessThan(0), () => {
      const { x: radius, y: row, z: softness, w: scene } = settings(int(tag.x.negate().sub(1))).toVar()
      const same = tag.y.equal(plane)
      const pixelArt = filter.y.equal(1)
      const relative = vec2(delta.x.negate(), delta.y).mul(filter.x)
      const offset = pixelArt.select(relative.round(), relative).toVar()
      const shadow = radialShadow({
        strip,
        offset,
        distance: offset.length().toVar(),
        radius,
        row,
        width: float(textureSize(strip, int(0)).x).div(4),
        same,
        pixelArt,
        filter: filter.zw,
        softness,
      })
      weight.assign(same.select(shadow, scene))
    })
    return weight
  }
}
