import { linear } from '../../encode/encode.ts'
import { rainVertex } from '../../geometry/rain.ts'
export { rainPosition, rainOpacity } from '../../geometry/rain.ts'
import { retroLightSlots } from '../light/slots.ts'
import { rainEyeTime } from './slots.ts'
import { Discard, Fn, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { sheltered } from '../light/environment.ts'
import { drawInputs, recordAt, rows } from '../light/inputs.ts'

export const buildRetroRain: Pick<ShaderSource, 'features' | 'inputs' | 'build'> = {
  features: ['PAINTED'],
  inputs: drawInputs,
  build({ input, choice }) {
    const draw = rows(input, 'draw'),
      lights = retroLightSlots(rows(input, 'lights'))
    const { position, opacity, place } = rainVertex(draw, rainEyeTime(draw))
    return {
      position,
      colour: Fn(() => {
        Discard(sheltered(recordAt(input('environment') as TextureNode), lights.hasEnvironment, place))
        const colour = vec3(0.63, 0.82, 1)
        return choice.features.includes('FILM_LINEAR')
          ? linear(colour.mul(colour), opacity)
          : vec4(0.63, 0.82, 1, opacity)
      })(),
    }
  },
}
