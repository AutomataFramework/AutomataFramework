import { angleOf, clamp, type Facing, type Vector2D, type Vector3D } from '@automataframework/core'

export type CompassMark = { id: string; kind: 'goal' | 'pin'; position2D: Vector2D }
export type CompassPlace = {
  id: string
  kind: 'goal' | 'pin' | 'north' | 'east' | 'south' | 'west'
  share: number
  side: 'on' | 'left' | 'right'
  distance: number
  more: number
}

export function flatPlace(place: Vector2D | Vector3D): Vector2D {
  return 'z' in place ? { x: place.x, y: place.z } : place
}

export function pinPlace(map: Vector2D, { origin3D, scale }: { origin3D: Vector3D; scale: number }): Vector2D {
  return { x: origin3D.x + map.x / scale, y: origin3D.z + map.y / scale }
}

const letters = ['north', 'east', 'south', 'west'] as const
const byShare = (one: CompassPlace, two: CompassPlace) =>
  one.share - two.share || (one.id < two.id ? -1 : one.id > two.id ? 1 : 0)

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
    return place(id, kind, distance ? angleOf(east, north) * 57.29577951308232 : facing.degrees, distance)
  })
  const places: CompassPlace[] = []
  for (const mark of candidates.toSorted((one, two) => one.distance - two.distance || byShare(one, two))) {
    const near = places.find((other) => Math.abs(other.share - mark.share) < gap)
    if (near) near.more++
    else places.push(mark)
  }
  for (const [index, letter] of letters.entries()) places.push(place(letter, letter, index * 90, 0))
  return places.toSorted(byShare)
}
