import type { ShaderSource } from '@automataframework/core/render'
import type { ClothBinding3D } from '../../figure-draw/render/shared.ts'
import type { BuiltMesh3D, BoneRows3D, TextureSource3D } from '../../index.ts'
export type Command3D = {
  shader: ShaderSource
  batch?: import('../../draw/list.ts').Batch3D
  vertices: Vertices3D
  data: Vertices3D
  image?: TextureSource3D | undefined
  cloth?: ClothBinding3D | undefined
  decal?: boolean
  rows?: BoneRows3D
  prior?: BoneRows3D
  figure?: boolean
  normal?: TextureSource3D | undefined
  atlas?: TextureSource3D | undefined
  blend: boolean
}
// 20 vectors of draw data, then the model transform.
// WebGPU also takes the last projection and model for motion vectors.
export const uniforms3D = () => new Float32Array(32 * 4)
type Vertices3D = Float32Array<ArrayBuffer>
export function packScene3D(mesh: BuiltMesh3D) {
  const vertices = new Float32Array(mesh.sky.length * 17)
  for (let i = 0; i < mesh.sky.length; i++) {
    const offset = i * 17
    for (const [j, attribute] of [mesh.positions, mesh.normals, mesh.tangents].entries())
      vertices.set(attribute.subarray(i * 3, i * 3 + 3), offset + j * 3)
    vertices.set(mesh.uv.subarray(i * 2, i * 2 + 2), offset + 9)
    vertices.set(mesh.lightmapUV.subarray(i * 2, i * 2 + 2), offset + 11)
    vertices.set(
      [mesh.sky[i]! / 255, mesh.bentNormals[i * 2]! / 127, mesh.bentNormals[i * 2 + 1]! / 127, mesh.owner],
      offset + 13,
    )
  }
  return vertices
}
