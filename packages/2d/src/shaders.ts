import type { ShaderSource } from '@automataframework/core/render'
import { attribute, screenUV, varying, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'

/** The top edge of the quad is the water line. Tint the reflection with the sprite's colour. */
export const waterShader2D: ShaderSource = {
  name: 'waterShader2D',
  features: [],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'backBuffer', type: 'texture' },
  ],
  build({ input }) {
    const picture = input('backBuffer') as TextureNode
    const transform = input('transform') as Node<'mat4'>
    const centre = attribute<'vec3'>('centre', 'vec3')
    const down = attribute<'vec4'>('axes', 'vec4').zw
    const top = transform.mul(vec4(centre.xy.sub(down), centre.z, 1))
    const twiceLine = varying(top.y.oneMinus())
    const depth = screenUV.y.mul(2).sub(twiceLine)
    const ripple = depth.mul(123).sin().mul(depth).mul(0.012)
    return { colour: picture.sample(vec2(screenUV.x.add(ripple), twiceLine.sub(screenUV.y))) }
  },
}

export { radialShadowShader2D } from './light/shaders/map.ts'
export { lightReceiverShader2D } from './light/shaders/receiver.ts'
export { groundShadowShader2D } from './light/shaders/ground.ts'
export { lightShader2D } from './light/shaders/light.ts'
