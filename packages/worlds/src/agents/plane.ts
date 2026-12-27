import type { Vector2D, Vector3D, WorldQuery3D } from '@automataframework/core'

/** Defines the origin and scale for projecting the world onto a map. */
export type MapPlane = { origin3D: Vector3D; scale: number }

/**
 * Projects a world position onto a map plane.
 * @param position3D - World position to project.
 */
export function toMap2D({ origin3D, scale }: MapPlane, position3D: Vector3D): Vector2D {
  return { x: (position3D.x - origin3D.x) * scale, y: (position3D.z - origin3D.z) * scale }
}

/**
 * Converts a map point to a world position on the ground.
 * @param position2D - Map coordinates.
 * @param query - World ground lookup.
 * @param reach - Ground search distance.
 */
export function fromMap2D(
  { origin3D, scale }: MapPlane,
  position2D: Vector2D,
  query: Pick<WorldQuery3D, 'ground'>,
  reach: number,
): Vector3D | null {
  const x = origin3D.x + position2D.x / scale
  const z = origin3D.z + position2D.y / scale
  const hit = query.ground({ x, y: origin3D.y, z }, reach)
  return hit ? { x, y: hit.position3D.y, z } : null
}
