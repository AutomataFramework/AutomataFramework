import { screenUV, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'
import { sharpen } from './sharpen.ts'
import { tone } from './colour.ts'

/** The last step of a picture: light becomes a display colour. `film` is described at `tone`. */
export const grade: ShaderSource = {
  name: 'grade',
  features: ['SHARPEN', 'DEBAND'],
  parameters: [],
  inputs: [
    { name: 'picture', type: 'texture' },
    { name: 'film', type: 'vec4', length: 5 },
  ],
  build({ input, choice }) {
    const picture = input('picture') as TextureNode
    const film = input('film') as unknown as UniformArrayNode<'vec4'>
    const { z: strength } = film.element(4) as unknown as Node<'vec4'> & { z: Node<'float'> }
    const light = choice.features.includes('SHARPEN')
      ? sharpen(picture, strength, screenUV)
      : picture.sample(screenUV).rgb
    return { colour: vec4(tone(film, light, screenUV, choice.features.includes('DEBAND')), 1) }
  },
}
