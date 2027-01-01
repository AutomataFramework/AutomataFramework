import { add3D, cross, dot, length3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'

type Polygon = Vector3D[]
type Face = { points: Polygon; normal: Vector3D }
const tolerance = 1e-8

function hasArea(points: Polygon) {
  if (points.length < 3) return false
  const origin = points[0]!
  for (let index = 2; index < points.length; index++) {
    const a = subtract3D(points[index - 1]!, origin)
    const b = subtract3D(points[index]!, origin)
    if (length3D(cross(a, b)) > 1e-12) return true
  }
  return false
}

function split(points: Polygon, origin: Vector3D, axis: Vector3D) {
  const inside: Polygon = []
  const outside: Polygon = []
  for (const [index, a] of points.entries()) {
    const b = points[(index + 1) % points.length]!
    const start = dot(subtract3D(a, origin), axis)
    const end = dot(subtract3D(b, origin), axis)
    if (start >= 0) inside.push(a)
    if (start <= 0) outside.push(a)
    if (start * end < 0) {
      const hit = add3D(a, scale3D(subtract3D(b, a), start / (start - end)))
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
    if (!hasArea(inside)) return
    if (hasArea(outside)) remaining.push(outside)
    overlap = inside
  }
  return remaining
}

export function coverage(face: Face, winners: Face[]) {
  let remaining = [face.points]
  let touched = false
  for (const winner of winners) {
    if (length3D(cross(face.normal, winner.normal)) > tolerance) continue
    if (
      winner.points.some((point) => {
        const distance = dot(face.normal, subtract3D(point, face.points[0]!))
        return distance < -tolerance || distance > tolerance
      })
    )
      continue
    remaining = remaining.flatMap((polygon) => {
      const pieces = subtract(polygon, winner)
      if (!pieces) return [polygon]
      touched = true
      return pieces
    })
    if (!remaining.length) return 'covered'
  }
  return touched ? 'partial' : 'clear'
}
