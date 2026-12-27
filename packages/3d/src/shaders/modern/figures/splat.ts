import { figureTint } from '../../shared/slots.ts'
import { Discard, Fn, attribute, varying } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { splatCovers } from '../../splat/footprint.ts'
import { splatVertex } from '../../splat/splat.ts'
import { shadowResult, lightLimit } from '../forward/surface.ts'
import { figureBindings, figureResult, pose } from './figure.ts'

export const modernSplat: ShaderSource = {
  name: 'modern splat',
  features: ['ORTHOGRAPHIC', 'DEBAND', 'DEPTH_ONLY', 'HDR', 'CONTACT', 'UNLIT'],
  parameters: lightLimit,
  inputs: figureBindings,
  build(context) {
    const depthOnly = context.choice.features.includes('DEPTH_ONLY')
    const vertex = pose(context, true)
    const { position: centre, transform, data, normals } = vertex
    const { position, axis, local, filter } = splatVertex(
      centre,
      transform,
      normals,
      data.draw,
      context.choice.features.includes('ORTHOGRAPHIC'),
      depthOnly,
    )
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    const discard = () => Discard(splatCovers(local, tint.a, filter).not())
    if (depthOnly) {
      const shadow = shadowResult(position)
      return {
        ...shadow,
        colour: Fn(() => {
          discard()
          return shadow.colour
        })(),
      }
    }
    const result = figureResult(context, vertex, axis, tint.rgb.mul(figureTint(data.draw)), true)
    return {
      ...result,
      position,
      colour: Fn(() => {
        discard()
        return result.colour
      })(),
    }
  },
}
