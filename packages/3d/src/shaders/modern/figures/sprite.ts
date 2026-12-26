import type { ShaderSource } from '@automataframework/core/render'
import { vec4 } from 'three/tsl'
import { spriteFinish, spriteVertex, spriteInputs } from '../../shared/sprite.ts'
import { modernLighting } from '../lighting/light.ts'
import { shadowResult, forwardInputs, lightLimit, projection } from '../forward/surface.ts'
import { figureResult } from './figure.ts'

const sunDirectionSlot = 0
export const modernSprite: ShaderSource = {
  name: 'modern sprite',
  features: ['DEBAND', 'HDR', 'UNLIT', 'DEPTH_ONLY', 'LINEAR'],
  parameters: lightLimit,
  inputs: [...forwardInputs, ...spriteInputs],
  build(context) {
    const data = modernLighting(context)
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const finish = spriteFinish(context, point, normal, texel.rgb, data.lights(sunDirectionSlot).xyz)
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return { ...shadowResult(position), colour: texel }
    const result = figureResult(context, { data, point, prior: point }, normal, texel.rgb, false, finish)
    return { position, colour: vec4(result.colour.rgb, texel.a), outputs: { ...result.outputs, ...outputs } }
  },
}
