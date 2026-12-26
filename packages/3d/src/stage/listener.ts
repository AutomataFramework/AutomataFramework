import { type Renderer, hasListener3D, listenFrom3D, normalize3D, subtract3D } from '@automataframework/core'
import type { DrawList3D, FrameTargets3D, Shot3D } from '../draw/list.ts'
import { postSolid3D } from '../render-graph/order/pass.ts'

export function listenFromShot3D(renderer: Renderer, { position3D, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot3D) {
  if (!hasListener3D(renderer)) listenFrom3D(renderer, position3D, normalize3D(subtract3D(target3D, position3D)), up3D)
}
export type FrameHooks3D = {
  postSolid(targets: FrameTargets3D, frame: DrawList3D): void
  beforePresent(targets: FrameTargets3D): void
}
export function frameHooks3D(hooks?: Partial<FrameHooks3D>): FrameHooks3D {
  return {
    postSolid: postSolid3D(hooks?.postSolid),
    beforePresent: (targets) => hooks?.beforePresent?.(targets),
  }
}
