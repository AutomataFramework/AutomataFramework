import {
  type Renderer,
  type SimulationView,
  faceFrom,
  hasListener,
  listenFrom3D,
  normalize3D,
  subtract3D,
} from '@automataframework/core'
import { cameraFacing3D } from '../../camera-rig/rig.ts'
import type { DrawList, FrameTargets, Shot } from '../../draw/list.ts'
import { postSolid3D } from '../../render-graph/order/pass.ts'

export function faceFromRig(simulation: SimulationView, renderer: Renderer) {
  const facing = cameraFacing3D(simulation)
  if (facing) faceFrom(renderer, facing)
}

/**
 * Aligns the audio listener with a camera shot.
 * @param renderer - Renderer for the current view.
 */
export function listenFromShot(renderer: Renderer, { position3D, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot) {
  if (!hasListener(renderer)) listenFrom3D(renderer, position3D, normalize3D(subtract3D(target3D, position3D)), up3D)
}
/** Runs custom rendering after opaque draws or before presentation. */
export type FrameHooks = {
  postSolid(targets: FrameTargets, frame: DrawList): void
  beforePresent(targets: FrameTargets): void
}
export function frameHooks3D(hooks?: Partial<FrameHooks>): FrameHooks {
  return {
    postSolid: postSolid3D(hooks?.postSolid),
    beforePresent: (targets) => hooks?.beforePresent?.(targets),
  }
}
