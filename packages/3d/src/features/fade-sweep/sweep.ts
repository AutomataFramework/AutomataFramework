import type { Vector3D, WorldQuery3D } from '@automataframework/core'
import type { CameraSettings3D, CameraTarget3D } from '../camera-settings/settings.ts'

/** Collect owners along the player's sight line after the camera has settled. */
export function fadeSweep3D(
  query: WorldQuery3D | null,
  { target, fadeable }: { target: Pick<CameraTarget3D, 'position3D' | 'body'>; fadeable?: readonly string[] },
  camera3D: Vector3D,
  { armRadius, headHeight }: Pick<CameraSettings3D['shoulder'], 'armRadius' | 'headHeight'>,
): string[] {
  const blockers: string[] = []
  if (!query) return blockers
  const focus3D = { ...target.position3D, y: target.position3D.y + headHeight }
  const collect = (layer: string, owners?: readonly string[]) => {
    const skip = [target.body, ...blockers]
    while (true) {
      const hit = query.sweep(focus3D, camera3D, armRadius, { mask: [layer], skip })
      if (!hit || skip.includes(hit.body)) break
      skip.push(hit.body)
      if (!owners || owners.includes(hit.body)) blockers.push(hit.body)
    }
  }
  collect('props')
  if (fadeable?.length) collect('world', fadeable)
  return blockers
}
