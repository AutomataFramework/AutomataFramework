/** Represents a vertex in a planar loop. */
export type Point2D = [number, number]
/** Defines a planar boundary with optional holes. */
export type Polygon2D = { loop2D: Point2D[]; holes2D?: Point2D[][] | undefined }

/**
 * Computes the signed turn through three points.
 * @param a - First point.
 * @param b - Middle point.
 * @param c - Final point.
 */
export function cross(a: Point2D, b: Point2D, c: Point2D) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
/**
 * Lists the edges of a closed loop.
 * @param loop - Vertices in boundary order.
 */
export function edges(loop: Point2D[]): [Point2D, Point2D][] {
  return loop.map((point, index) => [point, loop[(index + 1) % loop.length]!])
}
/**
 * Computes a polygon's signed area from its winding.
 * @param loop - Vertices in boundary order.
 */
export function signedArea2D(loop: Point2D[]) {
  return edges(loop).reduce((sum, [a, b]) => sum + cross(loop[0]!, a, b), 0) / 2
}
/**
 * Tests whether a point lies on a line segment.
 * @param a - Segment start.
 * @param b - Segment end.
 * @param p - Point to test.
 */
export function onSegment(a: Point2D, b: Point2D, p: Point2D) {
  return Math.abs(cross(a, b, p)) < 1e-10 && (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]) <= 0
}
/**
 * Tests two line segments for intersection.
 * @param a - First start.
 * @param b - First end.
 * @param c - Second start.
 * @param d - Second end.
 */
export function intersects2D(a: Point2D, b: Point2D, c: Point2D, d: Point2D) {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
    onSegment(a, b, c) ||
    onSegment(a, b, d) ||
    onSegment(c, d, a) ||
    onSegment(c, d, b)
  )
}
/**
 * Checks a polygon boundary for self-intersections.
 * @param loop - Vertices in boundary order.
 */
export function crosses2D(loop: Point2D[]) {
  const sides = edges(loop)
  return sides.some(([a, b], i) =>
    sides.some(([c, d], j) => {
      if (i === j) return a[0] === b[0] && a[1] === b[1]
      if (b === c) return onSegment(a, b, d) || onSegment(c, d, a)
      if (d === a) return false
      return intersects2D(a, b, c, d)
    }),
  )
}
/**
 * Tests a point against a polygon interior.
 * @param loop - Boundary vertices.
 * @param p - Point to test.
 */
export function insideLoop(loop: Point2D[], p: Point2D) {
  let inside = false
  for (const [a, b] of edges(loop)) {
    if (onSegment(a, b, p)) return false
    if (a[1] > p[1] !== b[1] > p[1] && cross(a, b, p) > 0 === b[1] > a[1]) inside = !inside
  }
  return inside
}
/**
 * Checks whether two loop boundaries meet.
 * @param first - First loop.
 * @param second - Second loop.
 */
export function loopsMeet(first: Point2D[], second: Point2D[]) {
  const sides = edges(second)
  return edges(first).some(([a, b]) => sides.some(([c, d]) => intersects2D(a, b, c, d)))
}
