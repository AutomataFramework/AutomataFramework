import type { ShaderSource } from '@automataframework/core/render'
import type { ClothBinding } from '../../figure-draw/render/shared.ts'
import { type Vertices3D } from '../materials/resources.ts'
import type { BoneRows, TextureSource } from '../../index.ts'
export type Command3D = {
  unlit?: boolean
  nearest?: boolean
  shader: ShaderSource
  batch?: import('../../draw/list.ts').Batch
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource | undefined
  maps?: ReturnType<typeof import('../../render-graph/geometry/maps.ts').surfaceMaps>
  cloth?: ClothBinding | undefined
  rows?: BoneRows
  figure?: boolean
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
export const uniforms3D = () => new Float32Array(24 * 4)
