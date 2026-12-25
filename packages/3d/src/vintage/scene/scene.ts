import type { ShaderSource } from '@automataframework/core/render'
import type { ClothBinding3D } from '../../figure-draw/render/shared.ts'
import { type Vertices3D } from '../materials/resources.ts'
import type { BoneRows3D, TextureSource3D } from '../../index.ts'
export type Command3D = {
  unlit?: boolean
  nearest?: boolean
  shader: ShaderSource
  batch?: import('../../draw/list.ts').Batch3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: ClothBinding3D | undefined
  rows?: BoneRows3D
  figure?: boolean
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
export const uniforms3D = () => new Float32Array(24 * 4)
