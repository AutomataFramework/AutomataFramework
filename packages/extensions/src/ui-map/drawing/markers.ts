import type { Marker, Vector2D } from '@automataframework/core'
import type { PlacesFile } from '../../levels/schema.ts'
import type { MapFloor } from '../../map-geometry/geometry.ts'
import type { MapFile } from '../../maps/schema.ts'

type Place = MapFile['places'][number]
export type Choose = (point: Vector2D, place?: Place, slot?: number) => void
export type MapMarker = Omit<Marker, 'kind'> & {
  kind: Marker['kind'] | 'room' | 'place' | 'pin'
  icon?: string | undefined
  place?: Place
  slot?: number
}

export function levelMarkers(file: PlacesFile | undefined): MapMarker[] {
  if (file?.kind !== 'places') return []
  const markers: MapMarker[] = []
  for (const glyph of ['door', 'checkpoint', 'sign'] as const)
    for (const { id, position2D } of file[`${glyph}s`]) markers.push({ kind: 'place', label: id, position2D, glyph })
  return markers
}

export function placeMarkers(file: MapFile): MapMarker[] {
  const legend = new Map(file.legend.map((row) => [row.id, row]))
  return file.places.map((place) => {
    const { icon, glyph = 'pin' } = legend.get(place.legend) ?? {}
    return { kind: 'place', label: place.name, position2D: place.position2D, place, icon, glyph }
  })
}

export function roomMarkers(floor: MapFloor): MapMarker[] {
  const rooms = new Map<string, { weight: number; x: number; y: number }>()
  for (const { kind, room, loops2D } of floor.areas) {
    if (!room || kind !== 'floor') continue
    const sum = rooms.get(room) ?? { weight: 0, x: 0, y: 0 }
    for (const [index, loop] of loops2D.entries()) {
      let weight = 0,
        x = 0,
        y = 0
      for (const [at, point] of loop.entries()) {
        const previous = loop.at(at - 1)!
        const cross = previous.x * point.y - previous.y * point.x
        weight += cross
        x += (previous.x + point.x) * cross
        y += (previous.y + point.y) * cross
      }
      // Holes subtract their area regardless of winding.
      const sign = Math.sign(weight) * (index === 0 ? 1 : -1)
      sum.weight += weight * sign
      sum.x += x * sign
      sum.y += y * sign
    }
    rooms.set(room, sum)
  }
  const markers: MapMarker[] = []
  for (const [label, { weight, x, y }] of rooms)
    if (weight > 0) markers.push({ kind: 'room', label, position2D: { x: x / (3 * weight), y: y / (3 * weight) } })
  return markers
}
