import type { ResourceUID } from '../fields/uid.ts'

/** Names the storage format of a texture. */
export type TextureFormat =
  'rgba8unorm' | 'rgba16float' | 'rg16float' | 'rgba32float' | 'depth24plus' | 'depth32float' | 'depth24plus-stencil8'
/** Specifies the value type of a shared shader input. */
export type GlobalUniformType = 'f32' | 'vec2' | 'vec3' | 'vec4'
/** Selects a comparison for the stencil buffer. */
export type StencilCompare =
  'always' | 'never' | 'equal' | 'notEqual' | 'less' | 'lessEqual' | 'greater' | 'greaterEqual'
/** Selects an operation on a stencil value. */
export type StencilChange = 'keep' | 'zero' | 'replace' | 'invert' | 'increment' | 'decrement'
/** Controls stencil comparisons, masks and updates. */
export type StencilTest = {
  readonly reference: number
  readonly compare?: StencilCompare | undefined
  readonly pass?: StencilChange | undefined
  readonly fail?: StencilChange | undefined
  readonly depthFail?: StencilChange | undefined
  readonly readMask?: number | undefined
  readonly writeMask?: number | undefined
}
/** Describes the shader variant selected for a draw. */
export type ShaderChoice = {
  readonly features?: readonly string[]
  readonly parameters?: Readonly<Record<string, number | boolean>>
}
/** How a program writes its result. Part of the program key. */
export type DrawState = {
  readonly stencil?: Omit<StencilTest, 'reference'>
  /** `none` when left out. */
  readonly blend?: 'none' | 'over' | 'premultiplied' | 'add'
  /** The side that is not drawn. `none` when left out. */
  readonly cull?: 'none' | 'back' | 'front'
  /** Left out, it tests, and writes when the program does not blend. */
  readonly depth?: { readonly test: boolean | 'farther' | 'always'; readonly write: boolean }
}
/** One program as the cache knows it. Plain data, so a list of them is a file. */
export type PipelineEntry = {
  /** The pipeline key: the program key, the target formats and the kind of geometry. */
  readonly id: string
  /** The name of a `ShaderSource`. */
  readonly source: string
  readonly choice?: ShaderChoice
  readonly state?: DrawState
  readonly targets: readonly TextureFormat[]
  readonly geometry: GeometryKind
}
/** Names the geometry layout expected by a shader. */
export type GeometryKind = 'screen' | 'sprite2D' | 'card' | 'mesh' | 'skinned' | 'splat' | 'skinnedSplat' | 'instances'

/** Optional startup hints for the renderer. */
export type PipelineManifest = {
  readonly format: 1
  readonly id: string
  readonly uid?: ResourceUID
  readonly kind: 'pipelines'
  readonly entries: readonly PipelineEntry[]
}
