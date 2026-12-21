export type BuiltMesh3D = {
  positions: Float32Array
  normals: Float32Array
  tangents: Float32Array
  uv: Float32Array
  lightmapUV: Float32Array
  sky: Uint8Array
  bentNormals: Int8Array
  material?: string
  condition?: 'pristine' | 'weathered' | 'worn'
  owner: number
}
export type BuiltScene3D = { meshes: readonly BuiltMesh3D[] }
