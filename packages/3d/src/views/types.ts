import type { QualityLevel, Vector3D } from '@automataframework/core'
import type { FilterEntry } from '@automataframework/core/render'
import type { FrameView3D } from '../render-graph/types.ts'

/** One more camera on the same world, drawn into a texture. */
export type SecondView = {
  readonly camera: FrameView3D['camera']
  /** Name of a look supplied to module3D. Defaults to the current look. */
  readonly look?: string
  /** Id of the atmosphere3D for this view only. */
  readonly atmosphere?: string
  /** Scene filters only. Display filters belong to the screen. */
  readonly filters?: readonly FilterEntry[]
  /** Cut a top-down shot at this height in metres. */
  readonly cutAt?: number
  /** Defaults to one tier below the main camera and never exceeds it. */
  readonly quality?: QualityLevel
  /** Keep points whose dot product with the world normal is at least distance. */
  readonly clip?: { readonly normal3D: Vector3D; readonly distance: number }
}
