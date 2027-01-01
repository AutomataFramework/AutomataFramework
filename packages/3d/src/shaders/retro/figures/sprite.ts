import { warp } from '../../geometry/grid.ts'
import { filmOutputs } from '../light/light.ts'
import { paintInput, vertexLighting } from '../../painted/light.ts'
import { radialInputs, radialLighting } from '../../shared/radial.ts'
import { clipTransform } from '../../shared/slots.ts'
import type { ShaderSource } from '@automataframework/core/render'
import { Fn, vec4 } from 'three/tsl'
import { spriteFinish, spriteVertex, spriteInputs } from '../../shared/sprite/quad.ts'
import { litInputs, lightingInputs } from '../light/inputs.ts'
import { figureColour } from './figure.ts'

export const buildRetroSprite: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['PAINTED', 'VERTEX_LAMPS', 'UNLIT', 'DEPTH_ONLY', 'LINEAR', 'ORTHOGRAPHIC', 'RADIAL', 'CLOUD_SHADOW'],
  inputs: [...litInputs, paintInput, ...spriteInputs, ...radialInputs],
  build(context) {
    const data = { ...lightingInputs(context), radial: radialLighting(context) }
    const { place, axis, point, normal, texel, outputs } = spriteVertex(context, (vertex, uv) =>
      warp(clipTransform(data.draw).mul(vec4(vertex, 1)), context, uv),
    )
    const finish = spriteFinish(context, point, normal, texel.rgb, data.lights.sunDirectionStrength.xyz)
    const position = clipTransform(data.draw).mul(vec4(place, 1))
    if (context.choice.features.includes('DEPTH_ONLY')) return { position, colour: texel }
    const colour = Fn(() => {
      const lit = figureColour(
        vertexLighting(data, context.choice.features, place, axis),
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
    const film = filmOutputs(context, data, point, normal, colour)
    return { position, priorPoint: place, albedo: texel.rgb, outputs: { ...film, ...outputs }, colour }
  },
}
