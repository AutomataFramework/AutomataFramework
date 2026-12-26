import type { ShaderSource } from '@automataframework/core/render'
import { vec4 } from 'three/tsl'
import { spriteVertex } from '../../shared/sprite.ts'
import { modernLighting } from '../lighting/light.ts'
import { forwardInputs, lightLimit, projection } from '../forward/surface.ts'
import { figureResult } from './figure.ts'

export const modernSprite: ShaderSource = {
  name: 'modern sprite',
  features: ['DEBAND', 'HDR', 'UNLIT'],
  parameters: lightLimit,
  inputs: [...forwardInputs, { name: 'picture', type: 'texture' }],
  build(context) {
    const data = modernLighting(context)
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const position = projection(context, data).mul(vec4(place, 1))
    const result = figureResult(context, { data, point, prior: point }, normal, texel.rgb, false)
    return { position, ...result, outputs: { ...result.outputs, ...outputs } }
  },
}
