import type { ContentKind } from '../kinds/kind.ts'
import type { Json } from '../lib/json.ts'
import type { FrameView } from './stage.ts'
import type { RenderType } from '../pipelines/render-type.ts'
import type { ShaderModule } from '../pipelines/shader.ts'

/** Exposes motion, flashing and presentation preferences to filters. */
export type FilterAccess = {
  readonly lessMotion: boolean
  readonly lessFlashing: boolean
  /** Cells per channel in the palette table. Omit or set to zero for an exact search. */
  readonly paletteTable?: 0 | 64
  readonly flags?: Readonly<Record<string, boolean>>
}
/** Describes the shader used for a full-screen effect. */
export type ScreenShader = ShaderModule<RenderType<'node'>>
/** Defines a configurable image filter. */
export type ScreenFilter = {
  readonly name: string
  /** Scene steps run first. Upscale and display steps draw at display size. */
  readonly space: 'scene' | 'upscale' | 'display'
  /** Sampling mode for the output texture. */
  readonly filter?: 'nearest' | 'linear'
  /** Bind the last output (default) or the last input to the shader's previous texture. */
  readonly historySource?: 'self' | 'input'
  readonly settings: ContentKind
  readonly shader: ScreenShader
  /** Bind file-backed settings once per renderer, before the first filter step. */
  open?(manifest: import('../kinds/manifest.ts').Manifest, read: (path: string) => Promise<Blob>): Promise<ScreenFilter>
  /** Selects program features once when the filter step is built. */
  features?(settings: Json, access: FilterAccess): readonly string[]
  safe?(settings: Json, access: FilterAccess): Json
  uniforms(settings: Json, frame: FrameView): Float32Array
}
/** Requests a named filter with per-step settings. */
export type FilterEntry = { readonly id: string; readonly name: string; readonly settings: Json; readonly on: boolean }
