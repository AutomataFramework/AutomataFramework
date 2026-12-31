import { distanceSquared2D, subtract2D, type Vector2D } from '@automataframework/core'
import { sliceFloors } from './floors.ts'
import { extent, simplify, type MapArea, type MapDoor, type MapGeometry, type MapSegment } from './geometry.ts'

type Point = readonly [number, number]
type Sector = {
  id: string
  region: string
  walkable?: boolean
  floor: number
  ceiling: number
  loop2D: readonly Point[]
  holes2D?: readonly (readonly Point[])[] | undefined
}
type Opening = { from: string; to: string; kind: MapDoor['kind']; a2D: Point; b2D: Point }
type SectorSource = { sectors: readonly Sector[]; openings: readonly Opening[] }
const point2D = ([x, y]: Point) => ({ x, y })

function wallPieces(a2D: Vector2D, b2D: Vector2D, passages: MapDoor[]) {
  if (!passages.length) return [{ a2D, b2D }]
  const direction = subtract2D(b2D, a2D)
  const squared = distanceSquared2D(a2D, b2D)
  const tolerance = 1e-7
  const along = (point: Vector2D) => {
    const { x, y } = subtract2D(point, a2D)
    if ((direction.x * y - direction.y * x) ** 2 <= tolerance ** 2 * squared) return direction.x * x + direction.y * y
  }
  const cuts = []
  for (const passage of passages) {
    const start = along(passage.a2D),
      end = along(passage.b2D)
    if (start === undefined || end === undefined) continue
    if (start < end) cuts.push({ start, end, a2D: passage.a2D, b2D: passage.b2D })
    if (end < start) cuts.push({ start: end, end: start, a2D: passage.b2D, b2D: passage.a2D })
  }
  const pieces: MapSegment[] = []
  let cursor = 0,
    point = a2D
  for (const cut of cuts.toSorted((one, two) => one.start - two.start)) {
    if (cut.end <= cursor || cut.start >= squared) continue
    if (cut.start > cursor) pieces.push({ a2D: point, b2D: cut.a2D })
    cursor = cut.end
    point = cut.b2D
  }
  if (cursor < squared) pieces.push({ a2D: point, b2D })
  return pieces
}

/**
 * Reads sector outlines, holes and openings into metre-based floors.
 * @param file - Sector plan with coordinate pairs and openings between sectors.
 */
export function geometryOfSectors(file: SectorSource): MapGeometry {
  const bounds = extent()
  const spans = file.sectors.map((sector) => ({ id: sector.id, low: sector.floor, high: sector.ceiling, sector }))
  const openings = new Map<string, MapDoor[]>()
  for (const { from, to, kind, a2D, b2D } of file.openings) {
    const door = { kind, a2D: point2D(a2D), b2D: point2D(b2D) }
    for (const id of [from, to]) {
      const list = openings.get(id)
      if (list) list.push(door)
      else openings.set(id, [door])
    }
  }
  const floors = sliceFloors(spans).map(({ id: floorId, from, to, items }) => {
    const doors = new Set<MapDoor>()
    const walls2D: MapSegment[] = []
    const areas = items.map(({ id, sector }): MapArea => {
      const passages: MapDoor[] = []
      for (const door of openings.get(id) ?? []) {
        doors.add(door)
        if (door.kind === 'open' || door.kind === 'step') passages.push(door)
      }
      const loops2D = [sector.loop2D, ...(sector.holes2D ?? [])].map((loop) => loop.map(point2D))
      for (const loop of loops2D) {
        for (const [index, point] of loop.entries()) {
          bounds.include(point.x, point.y)
          walls2D.push(...wallPieces(point, loop[(index + 1) % loop.length]!, passages))
        }
      }
      return { id, room: sector.region, kind: sector.walkable === false ? 'solid' : 'floor', loops2D }
    })
    return { id: floorId, from, to, areas, walls2D, doors2D: [...doors], lines2D: [] }
  })
  return simplify({ unit: 'metre', bounds2D: bounds.bounds(), floors })
}
