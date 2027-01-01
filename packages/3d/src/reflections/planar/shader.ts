import type { DrawState, ShaderSource } from '@automataframework/core/render'
import { attribute, screenUV, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'

/** Reserve one stencil bit while shading the visible side of the rectangle. */
export const maskState = {
  blend: 'over',
  depth: { test: true, write: true },
  stencil: { pass: 'replace', writeMask: 128 },
} satisfies DrawState
export const displayMask = { ...maskState, blend: 'none', depth: { test: true, write: false } } satisfies DrawState
/** Test and clear the mirror bit, keeping all other stencil users intact. */
export const sampleState = {
  blend: 'over',
  stencil: { compare: 'equal', pass: 'zero', readMask: 128, writeMask: 128 },
} satisfies DrawState

export const displaySample = { ...sampleState, blend: 'premultiplied' } satisfies DrawState
/** Screen coordinates of the reflected camera reverse the horizontal axis. */
export const mirrorShader: ShaderSource = {
  name: 'planar mirror',
  features: ['PICTURE', 'DISPLAY'],
  parameters: [],
  inputs: [
    { name: 'transform', type: 'mat4' },
    { name: 'finish', type: 'vec4' },
    { name: 'picture', type: 'texture', feature: 'PICTURE' },
  ],
  build({ choice, input }) {
    const position = (input('transform') as Node<'mat4'>).mul(vec4(attribute<'vec3'>('position', 'vec3'), 1))
    const finish = input('finish') as Node<'vec4'>
    if (!choice.features.includes('PICTURE')) return { position, colour: finish }
    const image = input('picture') as TextureNode
    const point = vec2(screenUV.x.oneMinus(), screenUV.y)
    const radius = finish.xy.mul(finish.z)
    const colour = image.sample(point).rgb.mul(4)
    const sides = image.sample(point.add(radius)).rgb.add(image.sample(point.sub(radius)).rgb)
    const diagonal = radius.mul(vec2(1, -1))
    const other = image.sample(point.add(diagonal)).rgb.add(image.sample(point.sub(diagonal)).rgb)
    const weight = choice.features.includes('DISPLAY') ? finish.w.mul(0.125) : 0.125
    return { position, colour: vec4(colour.add(sides).add(other).mul(weight), finish.w) }
  },
}
