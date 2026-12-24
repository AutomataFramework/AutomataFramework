import { Discard, Fn, attribute, varying, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'

/** A picture of a far building on a flat card. It is solid or not there, with nothing between. */
export const plainCard: ShaderSource = {
  name: 'plain card',
  features: [],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'picture', type: 'texture' },
  ],
  build({ input }) {
    const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
    return {
      position: (input('transform') as Node<'mat4'>).mul(vec4(attribute<'vec3'>('position', 'vec3'), 1)),
      colour: Fn(() => {
        const texel = (input('picture') as TextureNode).sample(uv).toVar()
        Discard(texel.a.lessThan(0.5))
        return vec4(texel.rgb, 1)
      })(),
    }
  },
}
