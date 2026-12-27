import { figureTint } from '../../shared/slots.ts'
import { Discard, Fn, attribute, varying, vec4 } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { splatCovers } from '../../splat/footprint.ts'
import { splatVertex } from '../../splat/splat.ts'
import { figureColour, figureInputs, figureVertex } from './figure.ts'

export const vintageSplat: ShaderSource = {
  name: 'vintage splat',
  features: ['ORTHOGRAPHIC', 'DEPTH_ONLY', 'UNLIT'],
  parameters: [],
  inputs: figureInputs,
  build(context) {
    const depthOnly = context.choice.features.includes('DEPTH_ONLY')
    const { position: centre, world, projection, normals, data } = figureVertex(context, true)
    const { position, axis, local, filter } = splatVertex(
      centre,
      projection,
      normals,
      data.draw,
      context.choice.features.includes('ORTHOGRAPHIC'),
      depthOnly,
    )
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    return {
      position,
      colour: Fn(() => {
        Discard(splatCovers(local, tint.a, filter).not())
        if (depthOnly) return vec4(0)
        return figureColour(
          data,
          world,
          axis,
          tint.rgb.mul(figureTint(data.draw)),
          false,
          context.choice.features.includes('UNLIT'),
          undefined,
          context.choice.features.includes('ORTHOGRAPHIC'),
        )
      })(),
    }
  },
}
