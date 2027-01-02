import type { BakedSky } from '../../render-graph/surfaces/baked-sky.ts'
import type { ShaderSource } from '@automataframework/core/render'
import { type Vertices3D } from '../materials/resources.ts'
import type { BoneRows, TextureSource } from '../../index.ts'
export type Command3D = {
  bakedSky?: BakedSky
  baked?: import('../../render-graph/geometry/maps.ts').BakedSurface | undefined
  unlit?: boolean
  nearest?: boolean
  shader: ShaderSource
  batch?: import('../../draw/list.ts').Batch
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource | undefined
  maps?: ReturnType<typeof import('../../render-graph/geometry/maps.ts').surfaceMaps>
  rows?: BoneRows
  figure?: boolean
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
export const uniforms3D = () => new Float32Array(24 * 4)
