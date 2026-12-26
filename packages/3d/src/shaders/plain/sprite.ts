import { Fn, vec4, Discard, varying } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { spriteInputs, spriteVertex } from '../shared/sprite.ts'
import { displayColour, rawInputs } from '../shared/raw.ts'
import { behindScene } from '../shared/fade.ts'
import { retroLight } from '../shared/light.ts'

export const plainSprite: ShaderSource = {
  name: 'plain sprite',
  features: ['RAW', 'UNLIT', 'LINEAR', 'FADED', 'ORTHOGRAPHIC'],
  parameters: [],
  inputs: [
    ...spriteInputs,
    ...rawInputs,
    { name: 'transform', type: 'mat4' },
    { name: 'light', type: 'vec4' },
    { name: 'surface', type: 'vec2' },
    { name: 'sceneDepth', type: 'depth', feature: 'FADED' },
  ],
  build(context) {
    const { input, choice } = context
    const { place, normal, texel, outputs } = spriteVertex(context)
    const position = (input('transform') as Node<'mat4'>).mul(vec4(place, 1))
    const raw = choice.features.includes('RAW')
    const faded = choice.features.includes('FADED')
    const clip = varying(position)
    return {
      position,
      ...(!raw && !faded && { outputs }),
      colour: Fn(() => {
        if (raw) return displayColour(input, clip, texel)
        if (faded) Discard(behindScene(input('sceneDepth') as TextureNode, clip))
        const light = retroLight(normal, input('light') as Node<'vec4'>, input('surface') as Node<'vec2'>)
        const unlit = choice.features.includes('UNLIT')
        if (faded) {
          const colour = unlit ? texel.rgb : texel.rgb.mul(light)
          return vec4(colour.mul(texel.a), texel.a)
        }
        return unlit ? texel : vec4(texel.rgb, light)
      })(),
    }
  },
}
