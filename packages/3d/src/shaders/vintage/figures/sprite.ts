import type { ShaderSource } from '@automataframework/core/render'
import { Fn, vec4 } from 'three/tsl'
import { spriteVertex } from '../../shared/sprite.ts'
import { litInputs, lightingInputs, matrixAt } from '../light/inputs.ts'
import { figureColour } from './figure.ts'

export const vintageSprite: ShaderSource = {
  name: 'vintage sprite',
  features: ['UNLIT'],
  parameters: [],
  inputs: [...litInputs, { name: 'picture', type: 'texture' }],
  build(context) {
    const data = lightingInputs(context.input)
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const position = matrixAt(data.draw, 0).mul(vec4(place, 1))
    return {
      position,
      outputs,
      colour: Fn(() =>
        figureColour(data, point, normal, texel.rgb, false, context.choice.features.includes('UNLIT')),
      )(),
    }
  },
}
