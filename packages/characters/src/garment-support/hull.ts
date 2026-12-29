import { add3D, cross, dot, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'

type Plane = { normal: Vector3D; limit: number }
const distance = (point: Vector3D, plane: Plane) => dot(point, plane.normal) - plane.limit

/** Distances where a unit ray enters and leaves a convex solid. */
export function clipRay(planes: readonly Plane[], origin: Vector3D, ray: Vector3D) {
  let near = 0,
    far = Infinity
  for (const plane of planes) {
    const rate = dot(ray, plane.normal)
    const gap = -distance(origin, plane)
    if (rate > 0) far = Math.min(far, gap / rate)
    else if (rate < 0) near = Math.max(near, gap / rate)
    else if (gap < 0) return
    if (far < near) return
  }
  return { near, far }
}

// Each new point replaces the faces it sees with a fan around their horizon.
function faces(points: readonly Vector3D[]) {
  function furthest(score: (point: Vector3D) => number) {
    let best = -Infinity,
      index = 0
    for (let i = 0; i < points.length; i++) {
      const value = score(points[i]!)
      if (value > best) {
        best = value
        index = i
      }
    }
    return index
  }
  const first = furthest((p) => p.y)
  const delta = (p: Vector3D) => subtract3D(p, points[first]!)
  const second = furthest((p) => length3D(delta(p)))
  const axis = delta(points[second]!)
  const third = furthest((p) => length3D(cross(axis, delta(p))))
  const normal = cross(axis, delta(points[third]!))
  const fourth = furthest((p) => Math.abs(dot(normal, delta(p))))
  const tetrahedron = [first, second, third, fourth]
  const inside = scale3D(
    tetrahedron.reduce((sum, index) => add3D(sum, points[index]!), { x: 0, y: 0, z: 0 }),
    0.25,
  )
  function face(a: number, b: number, c: number) {
    const start = points[a]!
    let unit = normalize3D(cross(subtract3D(points[b]!, start), subtract3D(points[c]!, start)))
    if (dot(unit, subtract3D(inside, start)) > 0) unit = scale3D(unit, -1)
    return { a, b, c, normal: unit, limit: dot(unit, start) }
  }
  const hull = tetrahedron.map((a, i) => face(a, tetrahedron[(i + 1) % 4]!, tetrahedron[(i + 2) % 4]!))
  const edges = new Map<number, [number, number]>()
  function edge(a: number, b: number) {
    const key = Math.min(a, b) * points.length + Math.max(a, b)
    if (!edges.delete(key)) edges.set(key, [a, b])
  }
  for (let index = 0; index < points.length; index++) {
    const point = points[index]!
    for (let i = hull.length - 1; i >= 0; i--) {
      const side = hull[i]!
      if (distance(point, side) <= 1e-9) continue
      edge(side.a, side.b)
      edge(side.b, side.c)
      edge(side.c, side.a)
      hull[i] = hull[hull.length - 1]!
      hull.pop()
    }
    for (const [a, b] of edges.values()) hull.push(face(a, b, index))
    edges.clear()
  }
  return hull
}

export function convexHull(joints: readonly [string, string], start: Vector3D, end: Vector3D, points: Vector3D[]) {
  const span = subtract3D(end, start)
  const axis = normalize3D(span)
  const length = length3D(span)
  const planes = faces(points)
  const low = { ...points[0]! },
    high = { ...low }
  for (const point of points)
    for (const key of ['x', 'y', 'z'] as const) {
      low[key] = Math.min(low[key], point[key])
      high[key] = Math.max(high[key], point[key])
    }
  function reach(direction3D: Vector3D, along: number) {
    const origin = add3D(start, scale3D(span, along))
    return cast(origin, normalize3D(direction3D))
  }
  function cast(origin: Vector3D, ray: Vector3D) {
    return clipRay(planes, origin, ray)?.far ?? 0
  }
  function contact(point: Vector3D, ease: number) {
    if (
      point.x < low.x - ease ||
      point.x > high.x + ease ||
      point.y < low.y - ease ||
      point.y > high.y + ease ||
      point.z < low.z - ease ||
      point.z > high.z + ease
    )
      return
    let nearest = -Infinity,
      normal = axis
    for (const plane of planes) {
      const gap = distance(point, plane)
      if (gap >= ease) return
      if (gap > nearest) {
        nearest = gap
        normal = plane.normal
      }
    }
    return scale3D(normal, ease - nearest)
  }
  // A capsule is inside the hull if both centers clear every face by its radius.
  function inset(radius: number, begin: number) {
    const along = (length + begin) / 2
    const center = add3D(start, scale3D(axis, along))
    for (const plane of planes) radius = Math.min(radius, -distance(center, plane))
    if (!(radius > 0)) return
    let forward = Math.max(0, length - along - radius)
    let back = Math.max(0, along - begin - radius)
    for (const plane of planes) {
      const gap = -distance(center, plane) - radius
      const rate = dot(axis, plane.normal)
      if (rate > 0) forward = Math.min(forward, gap / rate)
      if (rate < 0) back = Math.min(back, -gap / rate)
    }
    return { radius, from: along - back, to: along + forward }
  }
  return { joints, reach, cast, contact, start, axis, length, points, inset }
}
