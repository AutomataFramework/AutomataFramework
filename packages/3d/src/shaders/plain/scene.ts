import { Discard, Fn, attribute, dot, normalize, screenCoordinate, varying, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { bayerThreshold } from '@automataframework/core/render'
import { studioLight } from '../shared/light.ts'

/** A built scene in one colour for each material, under the studio light. */
export const plainScene: ShaderSource = {
  name: 'plain scene',
  // Leaves out the sides that face away from the eye, so a room is seen from outside.
  features: ['OPEN'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'tint', type: 'vec3' },
    { name: 'opacity', type: 'f32' },
    { name: 'eye', type: 'vec3', feature: 'OPEN' },
  ],
  build({ input, choice }) {
    const place = attribute<'vec3'>('position', 'vec3')
    const normal = attribute<'vec3'>('normal', 'vec3')
    const direction = varying(normal)
    const facing = choice.features.includes('OPEN') && varying(dot(normal, (input('eye') as Node<'vec3'>).sub(place)))
    return {
      position: (input('transform') as Node<'mat4'>).mul(vec4(place, 1)),
      colour: Fn(() => {
        // The cell counts from the top left on both backends. WebGL2 used to count it from the bottom.
        Discard((input('opacity') as Node<'float'>).lessThan(bayerThreshold(screenCoordinate.xy)))
        if (facing) Discard(facing.lessThan(0))
        return vec4((input('tint') as Node<'vec3'>).mul(studioLight(normalize(direction))), 1)
      })(),
    }
  },
}
