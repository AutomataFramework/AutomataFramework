import { attribute, varying, vec2, vec4 } from 'three/tsl'
import { LinearFilter, type Node, type TextureNode } from 'three/webgpu'
import type { DrawState, ShaderSource } from '@automataframework/core/render'

export const spriteState2D: DrawState = { blend: 'premultiplied', depth: { test: false, write: false } }

export const spriteCard2D: ShaderSource = {
  name: 'sprite card 2D',
  features: ['LINEAR'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'picture', type: 'texture' },
  ],
  build({ input, choice }) {
    // On WebGPU a nearest texture compiles to a texel load without a sampler. Warm the same variant a draw uses.
    const picture = input('picture') as TextureNode
    if (choice.features.includes('LINEAR')) {
      picture.value.magFilter = LinearFilter
      picture.value.minFilter = LinearFilter
    }
    const corner = attribute<'vec3'>('position', 'vec3').xy
    const centre = attribute<'vec3'>('centre', 'vec3')
    const axes = attribute<'vec4'>('axes', 'vec4')
    const region = attribute<'vec2'>('region', 'vec2')
    const tint = varying(attribute<'vec4'>('tint', 'vec4'))
    const point = centre.xy.add(axes.xy.mul(corner.x)).add(axes.zw.mul(corner.y))
    const local = corner.add(1).mul(0.5)
    const uv = varying(vec2(region.x.add(local.x.mul(region.y)), local.y))
    return {
      position: (input('transform') as Node<'mat4'>).mul(vec4(point, centre.z, 1)),
      colour: picture.sample(uv).mul(tint),
    }
  },
}
