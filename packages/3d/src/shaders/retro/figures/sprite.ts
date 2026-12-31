import { radialInputs, radialLighting } from '../../shared/radial.ts'
import { clipTransform } from '../../shared/slots.ts'
import type { ShaderSource } from '@automataframework/core/render'
import { Fn, vec4 } from 'three/tsl'
import { spriteFinish, spriteVertex, spriteInputs } from '../../shared/sprite/quad.ts'
import { litInputs, lightingInputs } from '../light/inputs.ts'
import { figureColour } from './figure.ts'

export const vintageSprite: ShaderSource = {
  name: 'vintage sprite',
  features: ['UNLIT', 'DEPTH_ONLY', 'LINEAR', 'ORTHOGRAPHIC', 'RADIAL', 'CLOUD_SHADOW'],
  parameters: [],
  inputs: [...litInputs, ...spriteInputs, ...radialInputs],
  build(context) {
    const data = { ...lightingInputs(context), radial: radialLighting(context) }
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const finish = spriteFinish(context, point, normal, texel.rgb, data.lights.sunDirectionStrength.xyz)
    const position = clipTransform(data.draw).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: texel }
    const colour = Fn(() => {
      const lit = figureColour(
        data,
        point,
        normal,
        texel.rgb,
        false,
        context.choice.features.includes('UNLIT'),
        finish,
        context.choice.features.includes('ORTHOGRAPHIC'),
      )
      return vec4(lit.rgb, texel.a)
    })()
    return { position, outputs, colour }
  },
}
