import type { Shading } from '@automataframework/core'
/** Supplies texture dimensions, pixel bytes and optional wrapping modes. */
export type TextureSource = {
  width: number
  height: number
  wrapS?: number
  wrapT?: number
  bytes: Uint8Array<ArrayBuffer>
}
/** Describes geometry buffers and how to update or release them. */
export type GeometryDescription = {
  shadowOnly?: 'front' | 'both'
  splatTriangles?: boolean
  layer?: number
  regions?: Uint8Array<ArrayBuffer>
  bodyRegions?: boolean
  vertices: Float32Array<ArrayBuffer>
  live?: { dirty?: boolean; release?: () => void }
  skin?: Float32Array<ArrayBuffer>
  texture?: Texture
  cutout?: boolean
  program?: Program3D
}
export type ProgramSource3D = { skinned?: boolean; pass: 'mesh' | 'splat' | 'card' | 'scene' }
/** Describes vertex and skin data prepared for drawing. */
export type Geometry = GeometryDescription
export type Program3D = ProgramSource3D
/** Supplies texture pixels and sampling bounds for a draw. */
export type Texture = TextureSource
/** Supplies shader values per instance. */
export type InstanceUniforms = Readonly<Record<string, number | readonly number[]>>
/** Groups geometry and draw state for submission together. */
export type Batch = {
  shading?: Shading
  opacity?: number
  picture?: TextureSource
  instances?: Float32Array
  material?: string
  instanceUniforms?: InstanceUniforms
  bark?: boolean
  geometry: Geometry
  joints?: Float32Array<ArrayBuffer> | undefined
  uniforms: Float32Array<ArrayBuffer>
}
/** Stores colour, depth and owner buffers at a common resolution. */
export type Targets = { width: number; height: number; colour: Uint8Array; depth: Float32Array; owner: Uint16Array }
export type SurfaceFrame3D = { background: number[]; program: Program3D; draws: Batch[] }
/** Weights groups of draws for a transition between frames. */
export type FadedFrame = { program: Program3D; draws: Batch[]; weight: number }[]
export function batchStore3D() {
  let bytes = 0
  return {
    createGeometry: (description: Geometry) => description,
    createTexture: (source: TextureSource) => source,
    createProgram: (description: Program3D) => description,
    account(size: number) {
      bytes += size
    },
    bytes: () => bytes,
  }
}
export type BatchStore3D = ReturnType<typeof batchStore3D>
