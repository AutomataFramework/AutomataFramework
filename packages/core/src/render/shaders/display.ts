import { dot, float, mix, screenCoordinate, screenUV, vec2, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'

const stripe = () => {
  const column = screenCoordinate.x.floor().mod(3)
  return vec3(column.equal(0), column.equal(1), column.equal(2))
}
const inputs = [
  { name: 'image', type: 'texture' },
  { name: 'imageSize', type: 'vec2' },
  { name: 'settings', type: 'vec4' },
] as const

export const crtScreen: ShaderSource = {
  name: 'CRT display',
  features: [],
  parameters: [],
  inputs: [...inputs, { name: 'glow', type: 'f32' }],
  build({ input }) {
    const image = input('image') as TextureNode
    const size = input('imageSize') as Node<'vec2'>
    const settings = input('settings') as Node<'vec4'>
    const p = screenUV.mul(2).sub(1)
    const q = p.mul(dot(p, p).mul(settings.w).add(1)).add(1).mul(0.5)
    const colour = image.sample(q).rgb
    const luminance = dot(colour, vec3(0.2126, 0.7152, 0.0722))
    const width = settings.x.add(luminance.mul(0.15))
    const distance = screenCoordinate.y.div(3).fract().sub(0.5).div(width)
    const beam = distance.mul(distance).mul(-0.5).exp()
    const emit = colour.mul(mix(float(1), beam, settings.y)).mul(mix(vec3(1), stripe(), settings.z))
    const at = (x: number, y: number) => image.sample(q.add(vec2(x, y).div(size))).rgb
    const halo = at(-2, 0)
      .add(at(2, 0))
      .add(at(0, -2))
      .add(at(0, 2))
      .mul(0.25)
      .mul(input('glow') as Node<'float'>)
    const edge = q.sub(0.5).abs()
    return { colour: vec4(edge.x.max(edge.y).greaterThan(0.5).select(vec3(0), emit.add(halo).clamp(0, 1)), 1) }
  },
}
export const lcdScreen: ShaderSource = {
  name: 'LCD display',
  features: [],
  parameters: [],
  inputs: [...inputs, { name: 'previous', type: 'texture' }],
  build({ input }) {
    const settings = input('settings') as Node<'vec4'>
    const current = (input('image') as TextureNode).sample(screenUV).rgb
    const previous = (input('previous') as TextureNode).sample(screenUV).rgb
    const gap = screenCoordinate.y.floor().mod(3).equal(2).select(settings.y.oneMinus(), float(1))
    const colour = mix(current, previous, settings.z)
      .mul(mix(vec3(1), stripe(), settings.x))
      .mul(gap)
    return { colour: vec4(colour, 1) }
  },
}
