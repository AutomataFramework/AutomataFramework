import type { SimulationHost } from '../world/host.ts'
import type { PipelineManifest } from '../pipelines/types.ts'
import type { QualityLevel, Stage } from './stage.ts'
import type { Manifest } from '../kinds/manifest.ts'
/** Configures a game renderer. */
export type RendererOptions = {
  readonly quality?: QualityLevel
  readonly pipelines?: PipelineManifest
  pipelineProgress?(fraction: number): void
  now?(): number
  readonly host?: SimulationHost
  readonly parent: HTMLElement
  readonly canvas?: HTMLCanvasElement
  readonly manifest?: Manifest
  readonly pixelArt?: boolean
  read?(path: string): Promise<Blob>
  setStage?(stage: Stage, timeUpdate: (milliseconds: number) => void): void
}
/** Declares a named presentation toggle with a default value. */
export type PresentationFlag = {
  readonly id: string
  readonly label: string
  readonly help?: string
  readonly default: boolean
}
