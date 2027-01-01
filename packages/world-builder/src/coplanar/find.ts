import { add3D, cross, dot, length3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'

export type Polygon = { point: Vector3D; u: number; v: number }[]
type Face = { points: Vector3D[]; normal: Vector3D }
const tolerance = 1e-8

export function hasArea(points: Vector3D[]) {
  if (points.length < 3) return false
  const origin = points[0]!
  for (let index = 2; index < points.length; index++) {
    const a = subtract3D(points[index - 1]!, origin)
    const b = subtract3D(points[index]!, origin)
    if (length3D(cross(a, b)) > 1e-12) return true
  }
  return false
}

function interpolate(a: Polygon[number], b: Polygon[number], t: number, point: Vector3D) {
  return { point, u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t }
}

// Split both sides of a shared edge at the same point so rasterization cannot open a T-junction.
export function stitch(triangle: Polygon, cuts: Vector3D[]): Polygon[] {
  if (!cuts.length || !hasArea(triangle.map((vertex) => vertex.point))) return [triangle]
  for (const [index, a] of triangle.entries()) {
    const b = triangle[(index + 1) % 3]!
    const edge = subtract3D(b.point, a.point)
    const squared = dot(edge, edge)
    if (!squared) continue
    for (const point of cuts) {
      const delta = subtract3D(point, a.point)
      const t = dot(delta, edge) / squared
      if (t <= tolerance || t >= 1 - tolerance) continue
      if (length3D(subtract3D(delta, scale3D(edge, t))) > 1e-12) continue
      const hit = interpolate(a, b, t, point)
      const opposite = triangle[(index + 2) % 3]!
      return [...stitch([a, hit, opposite], cuts), ...stitch([hit, b, opposite], cuts)]
    }
  }
  return [triangle]
}

function split(points: Polygon, origin: Vector3D, axis: Vector3D) {
  const inside: Polygon = []
  const outside: Polygon = []
  for (const [index, a] of points.entries()) {
    const b = points[(index + 1) % points.length]!
    const start = dot(subtract3D(a.point, origin), axis)
    const end = dot(subtract3D(b.point, origin), axis)
    if (start >= 0) inside.push(a)
    if (start <= 0) outside.push(a)
    if (start * end < 0) {
      const t = start / (start - end)
      const hit = interpolate(a, b, t, add3D(a.point, scale3D(subtract3D(b.point, a.point), t)))
      inside.push(hit)
      outside.push(hit)
    }
  }
  return { inside, outside }
}

// Keep the pieces outside each edge so several winning triangles can cover one face together.
function subtract(polygon: Polygon, winner: Face) {
  const remaining: Polygon[] = []
  let overlap = polygon
  for (const [index, origin] of winner.points.entries()) {
    const edge = subtract3D(winner.points[(index + 1) % 3]!, origin)
    const { inside, outside } = split(overlap, origin, cross(winner.normal, edge))
    if (!hasArea(inside.map((vertex) => vertex.point))) return
    if (hasArea(outside.map((vertex) => vertex.point))) remaining.push(outside)
    overlap = inside
  }
  return { remaining, overlap }
}

export function coverage(triangle: Polygon, normal: Vector3D, winners: Face[]) {
  let remaining = [triangle]
  const covered: Polygon[] = []
  for (const winner of winners) {
    if (dot(normal, winner.normal) < 1 - tolerance) continue
    if (
      winner.points.some((point) => {
        const distance = dot(normal, subtract3D(point, triangle[0]!.point))
        return distance < -tolerance || distance > tolerance
      })
    )
      continue
    remaining = remaining.flatMap((polygon) => {
      const pieces = subtract(polygon, winner)
      if (!pieces) return [polygon]
      covered.push(pieces.overlap)
      return pieces.remaining
    })
    if (!remaining.length) break
  }
  return { remaining, covered }
}
