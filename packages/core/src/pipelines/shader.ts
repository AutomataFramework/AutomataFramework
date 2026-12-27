import type { GlobalUniformType, ShaderChoice } from './types.ts'
/** Describes an input exposed by a shader. */
export type ShaderParameter = {
  readonly name: string
  readonly type: 'u32' | 'i32' | 'f32' | 'bool'
  readonly default: number | boolean
}
/** What a program reads while it draws, by name. */
export type ShaderInput = {
  readonly name: string
  /** `depth` is a picture in a depth format, which a shader reads as one number. */
  readonly type: GlobalUniformType | 'mat4' | 'texture' | 'cube' | 'depth'
  /** Array length, fixed or computed as `base + each * min(parameter, most)`. */
  readonly length?:
    number | { readonly parameter: string; readonly base: number; readonly each: number; readonly most: number }
  /** Read only when this feature is chosen, so a thing without a skin gives no bones. */
  readonly feature?: string
}
/** Declares shader features, parameters, inputs and a node builder. */
export type ShaderModule<ShaderNode = object> = {
  readonly name: string
  readonly features: readonly string[]
  readonly parameters: readonly ShaderParameter[]
  readonly instanceUniforms?: readonly { readonly name: string; readonly type: GlobalUniformType }[]
  readonly inputs: readonly ShaderInput[]
  /** Builds the nodes of one program for one choice. */
  build(context: ShaderContext<ShaderNode>): ShaderResult<ShaderNode>
}
export type ShaderContext<ShaderNode> = {
  readonly choice: Required<ShaderChoice>
  /** One node per name, shared by every program on this owner. */
  globals(name: string): ShaderNode
  /** The node of a declared input. */
  input(name: string): ShaderNode
}
/** What a program gives. A full-screen step gives `colour` alone. */
export type ShaderResult<ShaderNode> = {
  /** Where a vertex goes. Left out, the library's own projection. */
  readonly position?: ShaderNode
  readonly colour: ShaderNode
  /** Extra outputs by the name of their target. */
  readonly outputs?: Readonly<Record<string, ShaderNode>>
  /** Left out, the depth of the triangle. */
  readonly depth?: ShaderNode
  readonly polygonOffset?: { factor: number; units: number }
}

/** Loading core/render supplies the concrete GPU types. Simulation-only programs need no GPU declarations. */
export interface RenderTypes {
  choice: ShaderChoice
}
