import { quadCard, type ShaderSource } from '@automataframework/core/render'
import { Discard, Fn, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'

// Keep the card's vertex transform and finished alpha, including cutouts and group filters.
export function receiverShader(source: ShaderSource): ShaderSource {
  return {
    ...source,
    name: source === quadCard ? 'lightReceiverShader2D' : 'receiver / ' + source.name,
    inputs: [...source.inputs, { name: 'receiver', type: 'vec2' }],
    build(context) {
      const card = source.build(context)
      const receiver = context.input('receiver') as Node<'vec2'>
      return {
        ...card,
        colour: Fn(() => {
          Discard((card.colour as Node<'vec4'>).a.lessThan(0.5))
          return vec4(receiver, 0, 1)
        })(),
      }
    },
  }
}

/** Write the lit flag and plane code for card pixels with at least half coverage. */
export const lightReceiverShader2D: ShaderSource = receiverShader(quadCard)
