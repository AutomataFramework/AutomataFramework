export type Point2D = [number, number]
export type Polygon2D = { loop2D: Point2D[]; holes2D?: Point2D[][] | undefined }

export function cross(a: Point2D, b: Point2D, c: Point2D) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
export function edges(loop: Point2D[]): [Point2D, Point2D][] {
  return loop.map((point, index) => [point, loop[(index + 1) % loop.length]!])
}
export function signedArea2D(loop: Point2D[]) {
  return edges(loop).reduce((sum, [a, b]) => sum + cross(loop[0]!, a, b), 0) / 2
}
export function onSegment(a: Point2D, b: Point2D, p: Point2D) {
  return Math.abs(cross(a, b, p)) < 1e-10 && (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]) <= 0
}
export function intersects2D(a: Point2D, b: Point2D, c: Point2D, d: Point2D) {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
    onSegment(a, b, c) ||
    onSegment(a, b, d) ||
    onSegment(c, d, a) ||
    onSegment(c, d, b)
  )
}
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
export function insideLoop(loop: Point2D[], p: Point2D) {
  let inside = false
  for (const [a, b] of edges(loop)) {
    if (onSegment(a, b, p)) return false
    if (a[1] > p[1] !== b[1] > p[1] && cross(a, b, p) > 0 === b[1] > a[1]) inside = !inside
  }
  return inside
}
export function loopsMeet(first: Point2D[], second: Point2D[]) {
  const sides = edges(second)
  return edges(first).some(([a, b]) => sides.some(([c, d]) => intersects2D(a, b, c, d)))
}
