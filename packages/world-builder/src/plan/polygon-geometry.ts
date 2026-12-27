import {
  crossProduct2D as cross,
  loopEdges2D as edges,
  insideLoop2D as insideLoop,
  onSegment2D as onSegment,
  signedArea2D,
  type Point2D,
  type Polygon2D,
} from '@automataframework/3d/scene'

/** Describes a triangular region in a plane. */
export type Triangle2D = [Point2D, Point2D, Point2D]
/**
 * Evaluates a sloping surface's height at a point.
 * @param base - Height at the origin.
 * @param slope2D - Gradient along each axis.
 * @param origin2D - Reference point.
 * @param point2D - Position to sample.
 */
export function heightAt2D(base: number, slope2D: Point2D | undefined, origin2D: Point2D, point2D: Point2D) {
  return slope2D ? base + slope2D[0] * (point2D[0] - origin2D[0]) + slope2D[1] * (point2D[1] - origin2D[1]) : base
}
/**
 * Tests whether a point lies inside a polygon and outside its holes.
 * @param p - Point to test.
 */
export function contains2D({ loop2D, holes2D = [] }: Polygon2D, p: Point2D) {
  return (
    insideLoop(loop2D, p) &&
    !holes2D.some((hole) => insideLoop(hole, p) || edges(hole).some(([a, b]) => onSegment(a, b, p)))
  )
}
/**
 * Classifies a polygon's winding from its signed area.
 * @param loop - Ordered boundary vertices.
 */
export function winding2D(loop: Point2D[]) {
  return signedArea2D(loop) > 0 ? 'ccw' : 'cw'
}

function rightmost(loop: Point2D[]) {
  return loop.reduce((best, p) => (p[0] > best[0] ? p : best))
}
// Join each hole to the first boundary on its right, walking the bridge in both directions.
function bridge(outline: Point2D[], hole: Point2D[]) {
  const start = rightmost(hole)
  const [x, z] = start
  let nearest = Infinity
  let side = -1
  for (const [index, [a, b]] of edges(outline).entries()) {
    if (a[1] === b[1] || z < Math.min(a[1], b[1]) || z > Math.max(a[1], b[1])) continue
    const hit = a[0] + ((z - a[1]) * (b[0] - a[0])) / (b[1] - a[1])
    if (hit > x && hit < nearest) {
      nearest = hit
      side = index
    }
  }
  const a = outline[side]!,
    b = outline[(side + 1) % outline.length]!
  const end: Point2D = a[1] === z ? a : b[1] === z ? b : [nearest, z]
  const offset = hole.indexOf(start)
  outline.splice(
    side + 1,
    0,
    ...(end === a ? [] : [end]),
    ...hole.slice(offset),
    ...hole.slice(0, offset),
    start,
    ...(end === b ? [] : [end]),
  )
}
/** Splits a polygon with optional holes into triangles. */
export function triangulate2D({ loop2D, holes2D = [] }: Polygon2D) {
  const ring = loop2D.slice()
  for (const hole of holes2D.toSorted((a, b) => rightmost(b)[0] - rightmost(a)[0])) bridge(ring, hole)
  const triangles: Triangle2D[] = []
  while (ring.length > 2) {
    const ear = ring.findIndex((b, index) => {
      const a = ring.at(index - 1)!,
        c = ring[(index + 1) % ring.length]!
      if (cross(a, b, c) <= 0) return false
      if (
        ring.some(
          (p) => p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0,
        )
      )
        return false
      triangles.push([a, b, c])
      return true
    })
    if (ear < 0) throw new Error('Move the loop points farther apart so the floor can be divided into triangles.')
    ring.splice(ear, 1)
  }
  return triangles
}
type Distance = (point: Point2D) => number
function clip(loop: Point2D[], distance: Distance) {
  const result: Point2D[] = []
  for (const [a, b] of edges(loop)) {
    const start = distance(a),
      end = distance(b)
    if (start > 0) result.push(a)
    if (start > 0 !== end > 0) {
      const t = start / (start - end)
      result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
    }
  }
  return result
}
/**
 * Tests polygons for overlap subject to distance constraints.
 * @param first - First polygon.
 * @param second - Second polygon.
 * @param conditions - Additional distance tests.
 */
export function overlaps2D(first: Polygon2D, second: Polygon2D, conditions: Distance[] = []) {
  return trianglesOverlap(triangulate2D(first), triangulate2D(second), conditions)
}
export function trianglesOverlap(pieces: Triangle2D[], other: Triangle2D[], conditions: Distance[]) {
  return pieces.some((triangle) =>
    other.some((piece) => {
      let overlap: Point2D[] = triangle
      for (const [a, b] of edges(piece)) overlap = clip(overlap, (p) => cross(a, b, p))
      for (const condition of conditions) overlap = clip(overlap, condition)
      return signedArea2D(overlap) > 1e-12
    }),
  )
}
