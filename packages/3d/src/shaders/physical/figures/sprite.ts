import { radialInputs } from '../../shared/radial.ts'
import type { ShaderSource } from '@automataframework/core/render'
import { vec4 } from 'three/tsl'
import { spriteFinish, spriteVertex, spriteInputs } from '../../shared/sprite/quad.ts'
import { physicalLighting } from '../lighting/light.ts'
import { shadowResult, forwardInputs, lightLimit, projection } from '../forward/surface.ts'
import { figureResult } from './figure.ts'

export const physicalSprite: ShaderSource = {
  name: 'modern sprite',
  features: ['ORTHOGRAPHIC', 'DEBAND', 'HDR', 'CONTACT', 'UNLIT', 'DEPTH_ONLY', 'LINEAR', 'RADIAL', 'CLOUD_SHADOW'],
  parameters: lightLimit,
  inputs: [...forwardInputs, ...spriteInputs, ...radialInputs],
  build(context) {
    const data = physicalLighting(context)
    const { place, point, normal, texel, outputs } = spriteVertex(context)
    const finish = spriteFinish(context, point, normal, texel.rgb, data.lights.sunDirection)
    const position = projection(context, data).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return { ...shadowResult(position), colour: texel }
    const result = figureResult(context, { data, point, prior: point }, normal, texel.rgb, false, finish)
    return { position, colour: vec4(result.colour.rgb, texel.a), outputs: { ...result.outputs, ...outputs } }
  },
}
