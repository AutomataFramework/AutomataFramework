import { add3D, normalize3D, scale3D, subtract3D, type WorldQuery3D } from '@automataframework/core'
import { cameraSweep3D } from '../cameras/collision.ts'
import { fadeSweep3D } from '../cameras/sweep.ts'
import { updateWallFades3D, type WallFades3D } from '../cameras/fade.ts'
import type { CameraSettings3D, CameraTarget3D } from '../camera-content/settings.ts'
import type { CameraPose3D } from '../camera-content/requests.ts'
import { pose } from './poses.ts'

export type Walls = { holds: WallFades3D; fades: WallFades3D }
export function clearView(
  view: CameraPose3D,
  walls: Walls,
  query: WorldQuery3D | null,
  target: Pick<CameraTarget3D, 'position3D' | 'body'>,
  fadeable: readonly string[],
  settings: CameraSettings3D['shoulder'],
) {
  const { armMask, armRadius, armLeast, headHeight } = settings
  const pivot = { ...target.position3D, y: target.position3D.y + headHeight }
  const { hit, distance } = cameraSweep3D(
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
  updateWallFades3D(walls, fadeSweep3D(query, { target, fadeable }, view.position3D, settings))
  return view
}
