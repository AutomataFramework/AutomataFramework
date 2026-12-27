import type { Vector3D, WorldQuery3D } from '@automataframework/core'
import type { CameraSettings, CameraTarget } from '../camera-content/settings.ts'
export { cameraSweep } from './collision.ts'
/**
 * Collect owners along the player's sight line after the camera has settled.
 * @param query - World queries for camera collisions.
 * @param camera - Settled camera position.
 */
export function fadeSweep(
  query: WorldQuery3D | null,
  { target, fadeable }: { target: Pick<CameraTarget, 'position3D' | 'body'>; fadeable?: readonly string[] },
  camera: Vector3D,
  { armRadius, headHeight }: Pick<CameraSettings['shoulder'], 'armRadius' | 'headHeight'>,
): string[] {
  const blockers: string[] = []
  if (!query) return blockers
  const focus3D = { ...target.position3D, y: target.position3D.y + headHeight }
  const collect = (layer: string, owners?: readonly string[]) => {
    const skip = [target.body, ...blockers]
    while (true) {
      const hit = query.sweep(focus3D, camera, armRadius, { mask: [layer], skip })
      if (!hit || skip.includes(hit.body)) break
      skip.push(hit.body)
      if (!owners || owners.includes(hit.body)) blockers.push(hit.body)
    }
  }
  collect('props')
  if (fadeable?.length) collect('world', fadeable)
  return blockers
}
