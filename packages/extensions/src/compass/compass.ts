import { angleOf, clamp, type Facing, type Vector2D, type Vector3D } from '@automataframework/core'

/** A goal or map pin on the same ground plane as the view. */
export type CompassMark = { id: string; kind: 'goal' | 'pin'; position2D: Vector2D }

/** A position from left (-1) to right (1). The side identifies off-screen bearings and more counts hidden marks. */
export type CompassPlace = {
  id: string
  kind: CompassMark['kind'] | 'north' | 'east' | 'south' | 'west'
  share: number
  side: 'on' | 'left' | 'right'
  distance: number
  more: number
}

/**
 * Projects a world position onto the compass plane.
 * @param place - A flat point or a 3D point whose height is ignored.
 */
export function flatPlace(place: Vector2D | Vector3D): Vector2D {
  return 'z' in place ? { x: place.x, y: place.z } : place
}

/**
 * Converts a map pin to ground coordinates using the map origin and pixels per world unit.
 * @param map - Pixel coordinates of the pin on the map.
 */
export function pinPlace(map: Vector2D, { origin3D, scale }: { origin3D: Vector3D; scale: number }): Vector2D {
  return { x: origin3D.x + map.x / scale, y: origin3D.z + map.y / scale }
}

const directions = ['north', 'east', 'south', 'west'] as const

function byShare(left: CompassPlace, right: CompassPlace) {
  return left.share - right.share || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
}

function groupMarks(candidates: readonly CompassPlace[], gap: number) {
  const places: CompassPlace[] = []
  for (const mark of candidates.toSorted((left, right) => left.distance - right.distance || byShare(left, right))) {
    const nearest = places.find((place) => Math.abs(place.share - mark.share) < gap)
    if (nearest) nearest.more++
    else places.push(mark)
  }
  return places
}

/**
 * Places marks and cardinal directions from left to right. The nearest mark represents each group.
 * The span defaults to 180 degrees and the gap to 0.08 in share units.
 * @param facing - Ground position and clockwise heading from north.
 * @param marks - Goals and pins to place within the view or at its edges.
 */
export function compassPlaces(
  facing: Facing,
  marks: readonly CompassMark[],
  { span = 180, gap = 0.08 }: { span?: number; gap?: number } = {},
): CompassPlace[] {
  function place(id: string, kind: CompassPlace['kind'], bearing: number, distance: number): CompassPlace {
    const relative = ((((bearing - facing.degrees + 180) % 360) + 360) % 360) - 180
    const share = relative / (span / 2)
    return {
      id,
      kind,
      share: clamp(share, -1, 1),
      side: share < -1 ? 'left' : share > 1 ? 'right' : 'on',
      distance,
      more: 0,
    }
  }

  const candidates = marks.map(({ id, kind, position2D }) => {
    const east = position2D.x - facing.position2D.x
    const north = facing.position2D.y - position2D.y
    const distance = Math.sqrt(east * east + north * north)
    const bearing = distance ? angleOf(east, north) * (180 / Math.PI) : facing.degrees
    return place(id, kind, bearing, distance)
  })
  const places = groupMarks(candidates, gap)
  for (const [index, direction] of directions.entries()) places.push(place(direction, direction, index * 90, 0))
  return places.toSorted(byShare)
}
