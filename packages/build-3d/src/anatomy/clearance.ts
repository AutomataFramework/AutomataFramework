import { clamp, cross3D, dot3D, length3D, subtract3D, normalize3D, type Vector3D } from '@automataframework/core'
type Triangle = { points: Vector3D[]; edges: Vector3D[]; normal: Vector3D }
export function triangle3D(points: Vector3D[]) {
  const edges = points.map((point, index) => subtract3D(points[(index + 1) % 3]!, point))
  return { points, edges, normal: normalize3D(cross3D(edges[0]!, edges[1]!)) }
}
const clearance = 0.015 - 1e-7
function nearFace(point: Vector3D, edge: Vector3D, face: Triangle) {
  const delta = subtract3D(point, face.points[0]!)
  const distance = dot3D(delta, face.normal)
  const rate = dot3D(edge, face.normal)
  const inside = (p: Vector3D) =>
    face.edges.every((side, i) => dot3D(cross3D(side, subtract3D(p, face.points[i]!)), face.normal) >= 0)
  if (Math.abs(distance) < clearance && inside(point)) return true
  if (!rate) return false
  const t = -distance / rate
  return t > 0 && t < 1 && inside({ x: point.x + t * edge.x, y: point.y + t * edge.y, z: point.z + t * edge.z })
}
function nearEdges(start: Vector3D, u: Vector3D, end: Vector3D, v: Vector3D) {
  const delta = subtract3D(start, end)
  const a = dot3D(u, u),
    b = dot3D(u, v),
    c = dot3D(v, v),
    d = dot3D(u, delta),
    e = dot3D(v, delta)
  const determinant = a * c - b * b
  const along = determinant > 0 ? clamp((b * e - c * d) / determinant) : 0
  const t = clamp((b * along + e) / c)
  const s = clamp((b * t - d) / a)
  return (
    length3D({ x: delta.x + s * u.x - t * v.x, y: delta.y + s * u.y - t * v.y, z: delta.z + s * u.z - t * v.z }) <
    clearance
  )
}
export function tooClose(a: Triangle, b: Triangle) {
  for (const axis of ['x', 'y', 'z'] as const) {
    const left = a.points.map((p) => p[axis]),
      right = b.points.map((p) => p[axis])
    if (Math.max(...left) + clearance <= Math.min(...right) || Math.max(...right) + clearance <= Math.min(...left))
      return false
  }
  return (
    a.points.some((p, i) => nearFace(p, a.edges[i]!, b)) ||
    b.points.some((p, i) => nearFace(p, b.edges[i]!, a)) ||
    a.edges.some((edge, i) => b.edges.some((other, j) => nearEdges(a.points[i]!, edge, b.points[j]!, other)))
  )
}
