import type { ShaderSource } from '@automataframework/core/render'
import type { ClothBinding } from '../../figure-draw/render/shared.ts'
import type { BuiltMesh, BoneRows, TextureSource } from '../../index.ts'
export type Command3D = {
  shader: ShaderSource
  batch?: import('../../draw/list.ts').Batch
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource | undefined
  maps?: ReturnType<typeof import('../../render-graph/geometry/maps.ts').surfaceMaps>
  cloth?: ClothBinding | undefined
  nearest?: boolean
  decal?: boolean
  rows?: BoneRows
  prior?: BoneRows
  figure?: boolean
  normal?: TextureSource | undefined
  atlas?: TextureSource | undefined
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
// WebGPU also takes the last projection and model for motion vectors.
export const uniforms3D = () => new Float32Array(32 * 4)
type Vertices3D = Float32Array<ArrayBuffer>
export const sceneVertex = {
  stride: 17,
  position: 0,
  normal: 3,
  tangent: 6,
  uv: 9,
  lightmapUV: 11,
  skyOrIrradiance: 13,
} as const

export function packScene3D(mesh: BuiltMesh) {
  const vertices = new Float32Array(mesh.sky.length * sceneVertex.stride)
  for (let i = 0; i < mesh.sky.length; i++) {
    const offset = i * sceneVertex.stride
    const vector = i * 3
    const pair = i * 2
    vertices.set(mesh.positions.subarray(vector, vector + 3), offset + sceneVertex.position)
    vertices.set(mesh.normals.subarray(vector, vector + 3), offset + sceneVertex.normal)
    vertices.set(mesh.tangents.subarray(vector, vector + 3), offset + sceneVertex.tangent)
    vertices.set(mesh.uv.subarray(pair, pair + 2), offset + sceneVertex.uv)
    vertices.set(mesh.lightmapUV.subarray(pair, pair + 2), offset + sceneVertex.lightmapUV)
    vertices.set(
      [mesh.sky[i]! / 255, mesh.bentNormals[pair]! / 127, mesh.bentNormals[pair + 1]! / 127, mesh.owner],
      offset + sceneVertex.skyOrIrradiance,
    )
  }
  return vertices
}
