import { ivec2, screenCoordinate, textureLoad } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'
import { unpackDepthNode } from './depth.ts'

/** Copies a colour, a depth and an owner picture, as `read` gives them, into the targets of a pass. */
export const targetWriter: ShaderSource = {
  name: 'target writer',
  features: [],
  parameters: [],
  inputs: [
    { name: 'colour', type: 'texture' },
    { name: 'depth', type: 'texture' },
    { name: 'owner', type: 'texture' },
  ],
  build({ input }) {
    const texel = (name: string) => textureLoad(input(name) as TextureNode, ivec2(screenCoordinate.xy))
    return { colour: texel('colour'), depth: unpackDepthNode(texel('depth')), outputs: { owner: texel('owner') } }
  },
}
