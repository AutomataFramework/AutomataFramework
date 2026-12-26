import type { ShaderSource } from '@automataframework/core/render'
import { Fn, vec4 } from 'three/tsl'
import { spriteFinish, spriteVertex, spriteInputs } from '../../shared/sprite.ts'
import { litInputs, lightingInputs, matrixAt } from '../light/inputs.ts'
import { figureColour } from './figure.ts'

const sunDirectionSlot = 100
export const vintageSprite: ShaderSource = {
  name: 'vintage sprite',
  features: ['UNLIT', 'DEPTH_ONLY', 'LINEAR'],
  parameters: [],
  inputs: [...litInputs, ...spriteInputs],
  build(context) {
    const data = lightingInputs(context.input)
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const finish = spriteFinish(context, point, normal, texel.rgb, data.lights(sunDirectionSlot).xyz)
    const position = matrixAt(data.draw, 0).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: texel }
    const colour = Fn(() => {
      const lit = figureColour(data, point, normal, texel.rgb, false, context.choice.features.includes('UNLIT'), finish)
      return vec4(lit.rgb, texel.a)
    })()
    return { position, outputs, colour }
  },
}
