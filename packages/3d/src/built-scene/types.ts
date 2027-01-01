/** Carries vertex attributes and surface data for a built mesh. */
export type BuiltMesh = {
  positions: Float32Array
  normals: Float32Array
  tangents: Float32Array
  uv: Float32Array
  probePivot3D?: import('@automataframework/core').Vector3D | 'vertices'
  lightmapRegion?: string
  lightmapUV: Float32Array
  cornerOcclusion?: Uint8Array
  paintedLight?: Uint8Array
  sky: Uint8Array
  bentNormals: Int8Array
  material?: string
  condition?: 'pristine' | 'weathered' | 'worn'
  owner: number
}
/** Groups built meshes with optional opacity by owner. */
export type BuiltScene = {
  meshes: readonly BuiltMesh[]
  shards?: ReadonlyMap<string, import('./shards.ts').Shard[]>
  opacity?: (owner: number) => number
  surfaces?: {
    materials: Readonly<Record<string, import('../materials/material.ts').Material>>
    pictures: Readonly<Record<string, import('../geometry/batches.ts').TextureSource>>
  }
}
