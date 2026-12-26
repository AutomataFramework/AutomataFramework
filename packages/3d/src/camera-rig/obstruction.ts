import { add3D, normalize3D, scale3D, subtract3D, type WorldQuery3D } from '@automataframework/core'
import { cameraSweep } from '../cameras/collision.ts'
import { fadeSweep } from '../cameras/sweep.ts'
import { updateWallFades3D, type WallFades } from '../cameras/fade.ts'
import type { CameraSettings, CameraTarget } from '../camera-content/settings.ts'
import type { CameraPose } from '../camera-content/requests.ts'
import { pose } from './poses.ts'

export type Walls = { holds: WallFades; fades: WallFades }
export function clearView(
  view: CameraPose,
  walls: Walls,
  query: WorldQuery3D | null,
  target: Pick<CameraTarget, 'position3D' | 'body'>,
  fadeable: readonly string[],
  settings: CameraSettings['shoulder'],
) {
  const { armMask, armRadius, armLeast, headHeight } = settings
  const pivot = { ...target.position3D, y: target.position3D.y + headHeight }
  const { hit, distance } = cameraSweep(
    query,
    pivot,
    view.position3D,
    armRadius,
    { mask: armMask, skip: [target.body, ...fadeable] },
    armLeast,
  )
  if (hit) {
    const direction = normalize3D(subtract3D(view.position3D, pivot))
    view = pose(add3D(pivot, scale3D(direction, distance)), view.target3D, view.projection)
  }
  updateWallFades3D(walls, fadeSweep(query, { target, fadeable }, view.position3D, settings))
  return view
}
