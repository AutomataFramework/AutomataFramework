import type { FadedFrame3D, SurfaceFrame3D, Targets3D } from '../geometry/batches.ts'
import type { Matrix4 } from '../geometry/matrix.ts'
export type { Shot3D } from '../cameras/camera.ts'

export type { BuiltMesh3D, BuiltScene3D } from '../built-scene/types.ts'
export type { Batch3D } from '../geometry/batches.ts'

export { isFigureBatch3D, type FigureBatch3D } from './figure.ts'
export type QualityTier3D = 1 | 2 | 3

/** Batches are borrowed from the stage until its next draw. */
export type DrawList3D = {
  projection: Matrix4
  solid: SurfaceFrame3D
  raw?: import('../geometry/batches.ts').Batch3D[]
  faded: (FadedFrame3D[number] & { distance: number; owner: number })[]
}

/** Read all attachments together, only when requested. Passes stay on the GPU. */
export type FrameTargets3D = {
  width: number
  height: number
  colour: 'rgba8unorm' | 'rgba16float'
  depth: 'depth24plus' | 'depth32float' | 'depth24plus-stencil8'
  owner: 'rgba8unorm'
  read(): Promise<Targets3D>
  drawFaded(objects: FadedFrame3D): void
}
