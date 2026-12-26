import { type Renderer, hasListener, listenFrom3D, normalize3D, subtract3D } from '@automataframework/core'
import type { DrawList, FrameTargets, Shot } from '../draw/list.ts'
import { postSolid3D } from '../render-graph/order/pass.ts'

export function listenFromShot(renderer: Renderer, { position3D, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot) {
  if (!hasListener(renderer)) listenFrom3D(renderer, position3D, normalize3D(subtract3D(target3D, position3D)), up3D)
}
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
