import defaults from '../../screen/defaults.json' with { type: 'json' }
import { bloomKey, type BloomKeys } from '../../screen/bloom-key.ts'
import { filmSharpness } from '../../shared/slots.ts'
import { screenSlots } from './slots.ts'
import { Fn, If, Loop, float, int, ivec2, screenCoordinate, vec2, vec3, vec4 } from 'three/tsl'
import type { TextureNode, UniformArrayNode } from 'three/webgpu'
import { sharpen, gradeFilter, type ShaderSource } from '@automataframework/core/render'
import { rows, type Pair } from '../light/inputs.ts'
import { reconstruction } from './reconstruct.ts'

const halo = (image: TextureNode, uv: Pair, size: Pair, keys: BloomKeys) =>
  Fn(() => {
    const total = vec3(0).toVar()
    Loop(24, ({ i }) => {
      const ring = float(i.div(6)).toVar()
      const angle = float(i).mul(1.04719755).add(ring.mul(0.4))
      const offset = vec2(angle.cos(), angle.sin()).mul(ring.mul(2.85).add(1.65))
      const colour = image
        .sample(uv.add(offset.div(size)))
        .level(int(0))
        .rgb.toVar()
      const key = bloomKey(colour, keys.brightness, keys.warmth)
      total.addAssign(colour.mul(ring.mul(0.21).oneMinus()).mul(key))
    })
    return total.mul(0.051)
  })()

export function retroScreen(keys: BloomKeys): ShaderSource {
  return {
    name: 'vintage screen',
    features: ['DEBAND'],
    parameters: [],
    inputs: [
      { name: 'picture', type: 'texture' },
      { name: 'owners', type: 'texture' },
      { name: 'settings', type: 'vec4', length: 4 },
      { name: 'film', type: 'vec4', length: 5 },
    ],
    build({ input, choice }) {
      const image = input('picture') as TextureNode
      const settings = screenSlots(rows(input, 'settings')),
        film = input('film') as unknown as UniformArrayNode<'vec4'>
      return {
        colour: Fn(() => {
          const { nativeAt, composite, size } = reconstruction(image, input('owners') as TextureNode, settings)
          const output = settings.outputSize,
            uv = screenCoordinate.xy.div(output).toVar(),
            grid = uv.mul(size).toVar()
          const base = vec3(0).toVar()
          If(settings.bloomMode.lessThan(0), () => {
            base.assign(nativeAt(ivec2(grid)))
          }).Else(() => {
            base.assign(composite(grid))
            If(settings.bloomMode.greaterThan(0), () => {
              base.addAssign(halo(image, uv, size, keys).mul(base.oneMinus()))
            })
          })
          const strength = filmSharpness(rows(input, 'film'))
          If(strength.greaterThan(0), () => {
            base.addAssign(sharpen(image, strength, uv).sub(image.sample(uv).level(int(0)).rgb))
          })
          const colour = gradeFilter.tone(film, base, uv, choice.features.includes('DEBAND'))
          return vec4(colour, 1)
        })(),
      }
    },
  }
}
export const vintageScreen: ShaderSource = retroScreen(defaults.bloomKeys.retroLighting)
