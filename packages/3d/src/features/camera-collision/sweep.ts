import { length3D, subtract3D, type Vector3D, type WorldAsk3D, type WorldQuery3D } from '@automataframework/core'

/** Keep the raw hit for tier selection and the usable distance for camera placement. */
export function cameraSweep3D(
  query: WorldQuery3D | null,
  from3D: Vector3D,
  to3D: Vector3D,
  radius: number,
  ask: WorldAsk3D,
  least = 0,
) {
  const hit = query?.sweep(from3D, to3D, radius, ask) ?? null
  const reach = length3D(subtract3D(to3D, from3D))
  const distance = hit ? Math.max(least, hit.distance - radius) : reach
  return { hit, distance: Math.min(reach, distance) }
}
