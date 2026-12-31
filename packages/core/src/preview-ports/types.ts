import type { Place } from '../view/stage.ts'
import type { Simulation } from '../engine/types.ts'
import type { SimulationHost } from '../world/host.ts'
/** Records a sound's loudness at the listener and its contributing factors. */
export type HeardSound = {
  readonly id: string
  readonly sound: string
  readonly bus: string
  /** What reaches the ear, from 0 to 1. It is the product of `why`. */
  readonly loudness: number
  readonly at?: Place
  readonly why: readonly {
    readonly what: 'file' | 'row' | 'distance' | 'bus' | 'quieter' | 'player' | 'wall'
    readonly factor: number
  }[]
}
/** What `sound.preview` takes (section 6.6). In `core`. */
export type SoundPreviewRequest =
  | {
      readonly kind: 'sound'
      readonly id: string
      readonly count?: number
      readonly seed?: number
      readonly quality?: number | Readonly<Record<string, number>>
      readonly next?: boolean
    }
  | {
      readonly kind: 'transition'
      readonly id: string
      readonly from: string
      readonly to: string
      readonly music?: boolean
    }
/** What `sound.preview` answers. In `core`. */
export type SoundPreviewResult = {
  /** For a `randomizer` or `count` preview, the sound ids picked in order. Empty otherwise. */
  readonly picked: readonly string[]
}
/** Reports an issue found while checking a screen. */
export type ScreenProblem = {
  readonly screen: string
  readonly element: string
  readonly size: string
  readonly language: string
  readonly check: 'contrast' | 'target' | 'overlap' | 'cut' | 'wrap' | 'safeArea' | 'name' | 'focus' | 'movement'
  readonly found: string
  readonly needed: string
}

export type ScreenSelection = { screens?: string[]; sizes?: string[]; languages?: string[] }
type Access = {
  motion?: 0 | 1 | 2
  hitFlash?: boolean
  shakeStrength?: number
  buzz?: boolean
  rumbleStrength?: number
  textSize?: 0 | 1 | 2
  contrast?: 0 | 1 | 2
  palette?: 0 | 1 | 2 | 3
}
export type PoseRequest = {
  entity?: number
  figure?: string
  parameters?: Record<string, number | boolean>
  clip?: string
  frame?: number
}
type SoundSession = {
  play(request: SoundPreviewRequest | null, volume?: number, speed?: number): SoundPreviewResult
  moveEar(place: Place | null): void
  close(): void
}
type Page = {
  picture?: { entity: number; frames: string[] }
  effects?(): void
  check?(selection: ScreenSelection, signal: AbortSignal): Promise<ScreenProblem[]>
  access?(value: Access): () => void
  feel?(moment: {
    trauma: number
    kickPercent: number
    kickDirection: readonly [number, number, number]
    flash: number
    haptics?: { strength: number; milliseconds: number; phone: boolean }
  }): () => void
  quieter?(setting: string): number
  audio?: { open(simulation: Simulation): SoundSession; heard(): HeardSound[] }
  pose3D?(
    simulation: Simulation,
    request: PoseRequest,
    resolve: (entity: number) => { clip: string; joints?: readonly string[] }[],
  ): () => void
}
const key = Symbol('preview page')
/**
 * Gets or creates a host's preview page.
 * @param own - Host retaining the page.
 */
export function previewPage(own: SimulationHost): Page {
  let page = own.parts.get(key) as Page | undefined
  if (!page) {
    page = {}
    own.parts.set(key, page)
  }
  return page
}
