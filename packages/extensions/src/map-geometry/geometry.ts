import type { Vector2D } from '@automataframework/core'

/** The top left corner and extent of a map in world units. */
export type MapBounds = { x: number; y: number; width: number; height: number }
/** A filled polygon with an optional room and holes. */
export type MapArea = {
  id: string
  /** Shared by the areas of one room. Fog mode "room" and room labels use it. */
  room?: string | undefined
  kind: 'floor' | 'solid'
  /** The outline first, then any holes. Closed, not repeated at the end. */
  loops2D: readonly (readonly Vector2D[])[]
}
/** A wall or path between two points. */
export type MapSegment = { a2D: Vector2D; b2D: Vector2D }
/** A boundary between adjacent areas. */
export type MapDoor = MapSegment & { kind: 'open' | 'step' | 'door' | 'window' | 'partition' }
/** The polygons, walls, doors and paths at one level. */
export type MapFloor = {
  id: string
  /** Height band in the 3D world's units. A 2D map has one floor from -Infinity to Infinity. */
  from: number
  to: number
  areas: readonly MapArea[]
  walls2D: readonly MapSegment[]
  doors2D: readonly MapDoor[]
  /** Routes drawn as lines, for a `paths` graph. */
  lines2D: readonly MapSegment[]
}
/** All floors share the same world bounds and units. */
export type MapGeometry = { unit: 'pixel' | 'metre'; bounds2D: MapBounds; floors: readonly MapFloor[] }

export function extent() {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  return {
    include(x: number, y: number, width = 0, height = 0) {
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x + width)
      bottom = Math.max(bottom, y + height)
    },
    bounds(padding = 0): MapBounds {
      if (left === Infinity) return { x: 0, y: 0, width: 0, height: 0 }
      const width = right - left,
        height = bottom - top
      return {
        x: left - width * padding,
        y: top - height * padding,
        width: width + 2 * width * padding,
        height: height + 2 * height * padding,
      }
    },
  }
}

export function rectangle(x: number, y: number, width: number, height: number) {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ]
}

function distinct({ a2D, b2D }: MapSegment) {
  return a2D.x !== b2D.x || a2D.y !== b2D.y
}

/**
 * Removes duplicate and collinear vertices from each loop and discards zero-length segments.
 * @param geometry - World geometry to simplify without changing the input.
 */
export function simplify(geometry: MapGeometry): MapGeometry {
  const { width, height } = geometry.bounds2D
  const tolerance = 1e-6 * (width ** 2 + height ** 2)
  function simplifyLoop(loop: readonly Vector2D[]) {
    const points = loop.filter((point, index) => {
      const next = loop[(index + 1) % loop.length]!
      return point.x !== next.x || point.y !== next.y
    })
    const corners = points.filter(({ x, y }, index) => {
      const before = points.at(index - 1)!
      const after = points[(index + 1) % points.length]!
      const cross = (x - before.x) * (after.y - y) - (y - before.y) * (after.x - x)
      return Math.abs(cross) > tolerance
    })
    return corners.length >= 3 ? corners : loop
  }
  const floors = geometry.floors.map((floor) => ({
    ...floor,
    areas: floor.areas.map((area) => ({ ...area, loops2D: area.loops2D.map(simplifyLoop) })),
    walls2D: floor.walls2D.filter(distinct),
    doors2D: floor.doors2D.filter(distinct),
    lines2D: floor.lines2D.filter(distinct),
  }))
  return { ...geometry, floors }
}

export function ground(bounds2D: MapBounds, areas: MapArea[], lines2D: MapSegment[] = []) {
  return simplify({
    unit: 'pixel',
    bounds2D,
    floors: [{ id: 'floor-1', from: -Infinity, to: Infinity, areas, walls2D: [], doors2D: [], lines2D }],
  })
}
