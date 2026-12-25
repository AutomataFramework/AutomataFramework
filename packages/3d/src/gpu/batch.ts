import type { TextureSource3D } from './texture.ts'
export type GeometryDescription3D = {
  splatTriangles?: boolean
  layer?: number
  regions?: Uint8Array<ArrayBuffer>
  vertices: Float32Array<ArrayBuffer>
  live?: { dirty?: boolean; release?: () => void }
  skin?: Float32Array<ArrayBuffer>
  texture?: Texture3D
  cutout?: boolean
  program?: Program3D
}
export type ProgramSource3D = {
  faded?: Program3D
  skinned?: boolean
  vertex: string
  fragment: string
  wgsl: string
  pass: 'splat' | 'mesh' | 'write' | 'pack' | 'present'
}
export type Geometry3D = GeometryDescription3D
export type Program3D = ProgramSource3D
export type Texture3D = TextureSource3D
export type Batch3D = {
  bark?: boolean
  geometry: Geometry3D
  joints?: Float32Array<ArrayBuffer> | undefined
  uniforms: Float32Array<ArrayBuffer>
}
