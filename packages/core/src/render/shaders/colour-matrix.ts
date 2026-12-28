import { dot, screenUV, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'

export const colourMatrix: ShaderSource = {
  name: 'colourMatrix',
  features: [],
  parameters: [],
  inputs: [
    { name: 'picture', type: 'texture' },
    { name: 'red', type: 'vec4' },
    { name: 'green', type: 'vec4' },
    { name: 'blue', type: 'vec4' },
    { name: 'exposure', type: 'f32' },
  ],
  build({ input }) {
    const picture = (input('picture') as TextureNode).sample(screenUV)
    const exposed = picture.mul((input('exposure') as Node<'float'>).exp2()).clamp(0, 1)
    const colour = vec4(exposed.rgb, 1)
    const channel = (name: string) => dot(colour, input(name) as Node<'vec4'>).clamp(0, 1)
    return { colour: vec4(channel('red'), channel('green'), channel('blue'), exposed.a) }
  },
}
