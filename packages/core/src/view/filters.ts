import type { ContentKind } from '../kinds/kind.ts'
import type { Json } from '../lib/json.ts'
import type { FrameView } from './stage.ts'
import type { RenderType } from '../pipelines/render-type.ts'
import type { ShaderModule } from '../pipelines/shader.ts'

export type FilterAccess = {
  readonly lessMotion: boolean
  readonly lessFlashing: boolean
  readonly flags?: Readonly<Record<string, boolean>>
}
export type ScreenShader = ShaderModule<RenderType<'node'>>
export type ScreenFilter = {
  readonly name: string
  readonly space: 'scene' | 'display'
  readonly settings: ContentKind
  readonly shader: ScreenShader
  /** Bind file-backed settings once per renderer, before the first filter step. */
  open?(manifest: import('../kinds/manifest.ts').Manifest, read: (path: string) => Promise<Blob>): Promise<ScreenFilter>
  safe?(settings: Json, access: FilterAccess): Json
  uniforms(settings: Json, frame: FrameView): Float32Array
}
export type FilterEntry = { readonly id: string; readonly name: string; readonly settings: Json; readonly on: boolean }
