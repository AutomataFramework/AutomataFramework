import type { FadedFrame, SurfaceFrame3D, Targets } from '../geometry/batches.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
export type { Shot, ShotMask, ShotSway } from '../cameras/camera.ts'
export type { BuiltMesh, BuiltScene } from '../built-scene/types.ts'
export type { Batch } from '../geometry/batches.ts'
export { isFigureBatch, type FigureBatch } from './figure.ts'
/** Selects one of three rendering quality levels. */
export type QualityTier = 1 | 2 | 3
/** Batches are borrowed from the stage until its next draw. */
export type DrawList = {
  projection: Matrix4
  solid: SurfaceFrame3D
  late?: import('../sprites/late.ts').LateDraw[]
  raw?: import('../geometry/batches.ts').Batch[]
  faded: (FadedFrame[number] & { distance: number; owner: number })[]
}
/** Read all attachments together, only when requested. Passes stay on the GPU. */
export type FrameTargets = {
  width: number
  height: number
  colour: 'rgba8unorm' | 'rgba16float'
  depth: 'depth24plus' | 'depth32float' | 'depth24plus-stencil8'
  owner: 'rgba8unorm'
  read(): Promise<Targets>
  drawFaded(objects: FadedFrame): void
}
