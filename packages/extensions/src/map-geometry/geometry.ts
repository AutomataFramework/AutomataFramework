import type { Vector2D } from '@automataframework/core'

/** The top left corner and extent of a map in world units. */
export type MapBounds = { x: number; y: number; width: number; height: number }
/** A filled polygon whose last vertex connects back to the first. */
export type MapArea = { kind: 'floor' | 'solid'; points2D: readonly Vector2D[]; room?: string }
/** A wall or path between two points. */
export type MapSegment = { from2D: Vector2D; to2D: Vector2D }
/** The polygons, walls and paths at one level. */
export type MapFloor = {
  id: string
  areas2D: readonly MapArea[]
  walls2D: readonly MapSegment[]
  lines2D: readonly MapSegment[]
}
/** All floors share the same world bounds and units. */
export type MapGeometry = { bounds2D: MapBounds; unit: 'pixel' | 'metre'; floors: readonly MapFloor[] }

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

function distinct({ from2D, to2D }: MapSegment) {
  return from2D.x !== to2D.x || from2D.y !== to2D.y
}

/**
 * Removes collinear polygon vertices and zero-length walls and paths.
 * @param geometry - World geometry to simplify without changing the input.
 */
export function simplify(geometry: MapGeometry): MapGeometry {
  const { width, height } = geometry.bounds2D
  const tolerance = 1e-6 * (width ** 2 + height ** 2)
  function simplifyArea(area: MapArea) {
    const points = area.points2D.filter((point, index, loop) => {
      const next = loop[(index + 1) % loop.length]!
      return point.x !== next.x || point.y !== next.y
    })
    const corners = points.filter(({ x, y }, index) => {
      const before = points.at(index - 1)!
      const after = points[(index + 1) % points.length]!
      const cross = (x - before.x) * (after.y - y) - (y - before.y) * (after.x - x)
      return Math.abs(cross) >= tolerance
    })
    return { ...area, points2D: corners.length >= 3 ? corners : points }
  }
  const floors = geometry.floors.map((floor) => ({
    ...floor,
    areas2D: floor.areas2D.map(simplifyArea),
    walls2D: floor.walls2D.filter(distinct),
    lines2D: floor.lines2D.filter(distinct),
  }))
  return { ...geometry, floors }
}

export function ground(bounds2D: MapBounds, areas2D: MapArea[], lines2D: MapSegment[] = []) {
  return simplify({ bounds2D, unit: 'pixel', floors: [{ id: 'ground', areas2D, lines2D, walls2D: [] }] })
}
