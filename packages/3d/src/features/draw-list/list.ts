import type { FadedFrame3D, SurfaceFrame3D, Targets3D } from '../backend/backend.ts'
import type { Matrix4 } from '../maths/matrix.ts'
export type { Shot3D } from '../camera/camera.ts'

export type BuiltMesh3D = {
  positions: Float32Array
  normals: Float32Array
  tangents: Float32Array
  uv: Float32Array
  lightmapUV: Float32Array
  sky: Uint8Array
  bentNormals: Int8Array
  owner: number
}
export type BuiltScene3D = { meshes: readonly BuiltMesh3D[] }
export type QualityTier3D = 1 | 2 | 3

/** Batches are borrowed from the stage until its next draw. */
export type DrawList3D = {
  projection: Matrix4
  solid: SurfaceFrame3D
  faded: (FadedFrame3D[number] & { distance: number; owner: number })[]
}

/** Read all attachments together, only when requested. Passes stay on the GPU. */
export type FrameTargets3D = {
  width: number
  height: number
  colour: 'rgba8unorm' | 'rgba16float'
  depth: 'depth24plus' | 'depth32float'
  owner: 'r16uint'
  read(): Promise<Targets3D>
  drawFaded(objects: FadedFrame3D): void
}
