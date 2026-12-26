import type { Shading } from '@automataframework/core'
export type TextureSource3D = {
  width: number
  height: number
  wrapS?: number
  wrapT?: number
  bytes: Uint8Array<ArrayBuffer>
}
export type GeometryDescription3D = {
  shadowOnly?: 'front' | 'both'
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
export type ProgramSource3D = { skinned?: boolean; pass: 'mesh' | 'splat' | 'card' | 'scene' }
export type Geometry3D = GeometryDescription3D
export type Program3D = ProgramSource3D
export type Texture3D = TextureSource3D
export type InstanceUniforms3D = Readonly<Record<string, number | readonly number[]>>
export type Batch3D = {
  shading?: Shading
  opacity?: number
  picture?: TextureSource3D
  instances?: Float32Array
  material?: string
  instanceUniforms?: InstanceUniforms3D
  bark?: boolean
  geometry: Geometry3D
  joints?: Float32Array<ArrayBuffer> | undefined
  uniforms: Float32Array<ArrayBuffer>
}
export type Targets3D = { width: number; height: number; colour: Uint8Array; depth: Float32Array; owner: Uint16Array }
export type SurfaceFrame3D = { background: number[]; program: Program3D; draws: Batch3D[] }
export type FadedFrame3D = { program: Program3D; draws: Batch3D[]; weight: number }[]
export function batchStore3D() {
  let bytes = 0
  return {
    createGeometry: (description: Geometry3D) => description,
    createTexture: (source: TextureSource3D) => source,
    createProgram: (description: Program3D) => description,
    account(size: number) {
      bytes += size
    },
    bytes: () => bytes,
  }
}
export type BatchStore3D = ReturnType<typeof batchStore3D>
