import { flagOf, qualityOf, setFlag, type RuleMemory, type Vector2D } from '@automataframework/core'
import type { MapArea, MapBounds, MapFloor, MapGeometry } from '../map-geometry/geometry.ts'
import { floorAt } from '../map-geometry/floors.ts'
import { fogGrid, revealedRows, revealRows, rowKey } from './grid.ts'

/** Map settings used to record exploration independently of place discovery. */
export type FogMap = {
  id: string
  fog?: { mode: 'off' | 'room' | 'radius'; radius?: number | undefined } | undefined
  bounds2D?: MapBounds | undefined
  floors?: readonly Pick<MapFloor, 'id' | 'from' | 'to'>[] | undefined
}

const roomKey = (id: string, room: string) => `map.${id}.room.${room}`

export function containsPoint(loops2D: MapArea['loops2D'], { x, y }: Vector2D) {
  let inside = false
  for (const loop of loops2D) {
    let previous = loop.at(-1)!
    for (const point of loop) {
      if (point.y > y !== previous.y > y) {
        const crossing = point.x + ((y - point.y) * (previous.x - point.x)) / (previous.y - point.y)
        if (x < crossing) inside = !inside
      }
      previous = point
    }
  }
  return inside
}

function fogFloor(file: FogMap, floors: readonly MapFloor[], height?: number) {
  if (floors.length === 1 && !file.floors?.length) return floors[0]
  const ordered = floors.toSorted((one, two) => one.from - two.from)
  const bands = file.floors?.toSorted((one, two) => one.from - two.from)
  const band = bands && floorAt(bands, height)
  if (!band) return floorAt(ordered, height)
  return ordered.find((floor) => floor.id === band.id) ?? ordered[bands.indexOf(band)]
}

/**
 * Records explored cells or the current room in rule memory.
 * @param file - Map id and fog settings.
 * @param memory - Rule memory for the current run.
 * @param geometry - Geometry shared with the map drawing.
 * @param from - Map position with optional height to select a floor. Defaults to the lowest floor.
 */
export function revealFog(
  file: FogMap,
  memory: RuleMemory,
  geometry: MapGeometry,
  from: Vector2D & { height?: number },
): void {
  const { id, fog } = file
  if (!fog || fog.mode === 'off') return
  if (fog.mode === 'radius') {
    const bands = file.floors?.length ? file.floors : geometry.floors
    const ordered = bands.length > 1 ? bands.toSorted((one, two) => one.from - two.from) : bands
    const floor = floorAt(ordered, from.height)
    if (floor && fog.radius)
      revealRows(id, memory, floor.id, fogGrid(file.bounds2D ?? geometry.bounds2D, fog.radius), from, fog.radius)
    return
  }
  const floor = fogFloor(file, geometry.floors, from.height)
  if (!floor) return
  for (const { room, kind, loops2D } of floor.areas) {
    if (!room || kind !== 'floor' || !containsPoint(loops2D, from)) continue
    const key = roomKey(id, room)
    if (!flagOf(memory, key)) setFlag(memory, key, true)
    return
  }
}

/**
 * Reads the outlines and holes of each explored floor area, grouped by area.
 * @param id - Map id.
 * @param memory - Saved rule memory.
 * @param floor - Floor to draw.
 */
export function revealedRooms(id: string, memory: RuleMemory, floor: MapFloor): MapArea['loops2D'][] {
  const rooms: MapArea['loops2D'][] = []
  for (const { room, kind, loops2D } of floor.areas)
    if (room && kind === 'floor' && flagOf(memory, roomKey(id, room))) rooms.push(loops2D)
  return rooms
}

export type Explored = { rectangles: MapBounds[]; rooms: MapArea['loops2D'][] }

export function fogReader(file: FogMap, bounds2D: MapBounds, floorId: string, floor?: MapFloor) {
  const { id, fog } = file
  const grid = fog?.mode === 'radius' && fog.radius ? fogGrid(bounds2D, fog.radius) : undefined
  const keys: string[] = []
  if (grid) {
    for (let row = 0; row < grid.rows; row++)
      for (let word = 0; word < grid.words; word++) keys.push(rowKey(id, floorId, row, word))
  } else if (floor) {
    for (const { room, kind } of floor.areas) if (room && kind === 'floor') keys.push(roomKey(id, room))
  }
  const values: (number | boolean)[] = []
  let saved: Explored | undefined
  return (memory: RuleMemory) => {
    let changed = false
    for (let index = 0; index < keys.length; index++) {
      const value = qualityOf(memory, keys[index]!)
      if (value !== values[index]) changed = true
      values[index] = value
    }
    if (!saved || changed)
      saved = grid
        ? { rectangles: revealedRows(id, memory, floorId, grid), rooms: [] }
        : { rectangles: [], rooms: floor ? revealedRooms(id, memory, floor) : [] }
    return saved
  }
}
