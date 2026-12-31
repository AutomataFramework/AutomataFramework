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
      const ink = card.colour as Node<'vec4'>
      const lit = receiver.x.greaterThan(0)
      return {
        ...card,
        colour: Fn(() => {
          Discard(lit.and(ink.a.lessThan(0.5)))
          // Translucent unlit ink leaves the receiving plane beneath it intact.
          return lit.or(ink.a.greaterThanEqual(1)).select(vec4(receiver, 0, 1), vec4(0))
        })(),
        outputs: { unlit: lit.select(vec4(0, 0, 0, 1), ink) },
      }
    },
  }
}

/** Keep the receiving plane and the premultiplied unlit colour above it in separate targets. */
export const lightReceiverShader2D: ShaderSource = receiverShader(quadCard)
