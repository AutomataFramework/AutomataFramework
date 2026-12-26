import type { ContentPath } from './field.ts'

export type Reference = {
  kind: string
  id: string
  path: ContentPath
  /** A second valid target when no file of the first kind has this id. */
  alternativeKind?: string
  /** File names shadowed by local definitions at this use. */
  reserved?: readonly string[]
  /** A member of a list in a particular content file. */
  within?: { kind: string; id: string; list: string }
}
export type ReferenceNode = Readonly<Reference & { file: string; fixedPath?: true }>
export type ReferenceEdge = ReferenceNode & { readonly found: boolean }
export type CodeMention = { readonly file: string; readonly line: number; readonly id: string }
export type ReferenceGraph = {
  readonly format: 1
  readonly nodes: readonly ReferenceNode[]
  readonly edges: readonly ReferenceEdge[]
  readonly code: readonly CodeMention[]
}
