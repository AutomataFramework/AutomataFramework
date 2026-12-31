import { add3D, cross, dot, scale3D, subtract3D, type Vector3D } from '@automataframework/core'

type Polygon = { points: Vector3D[]; material: string; cap: boolean }
type Triangle = { indices: [number, number, number]; material: string; cap: boolean }
export type Shard = { vertices: Vector3D[]; faces: Triangle[]; centre: Vector3D; volume: number }

function cut(polygons: Polygon[], site: Vector3D, other: Vector3D, material: string) {
  const normal = subtract3D(other, site)
  const limit = dot(normal, normal) / 2
  const distance = (point: Vector3D) => dot(normal, subtract3D(point, site)) - limit
  const intersections = new Map<Vector3D, Map<Vector3D, Vector3D>>()
  function crossing(inner: Vector3D, outer: Vector3D) {
    const start = distance(inner)
    if (start === 0) return inner
    const edges = intersections.get(inner) ?? new Map<Vector3D, Vector3D>()
    intersections.set(inner, edges)
    let point = edges.get(outer)
    if (!point) {
      point = add3D(inner, scale3D(subtract3D(outer, inner), start / (start - distance(outer))))
      edges.set(outer, point)
    }
    return point
  }

  const kept: Polygon[] = []
  const boundary = new Map<Vector3D, Vector3D>()
  for (const polygon of polygons) {
    const points: Vector3D[] = []
    let inside = false
    let previous = polygon.points.at(-1)!
    let entry: Vector3D | undefined, exit: Vector3D | undefined
    for (const current of polygon.points) {
      const offset = distance(current)
      if (offset < 0) inside = true
      if (offset <= 0) {
        if (distance(previous) > 0) {
          entry = crossing(current, previous)
          if (entry !== current) points.push(entry)
        }
        points.push(current)
      } else if (distance(previous) <= 0) {
        exit = crossing(previous, current)
        if (exit !== previous) points.push(exit)
      }
      previous = current
    }
    if (inside && points.length >= 3) kept.push({ ...polygon, points })
    if (!entry || !exit || entry === exit) continue
    if (inside) {
      // The clipped face runs from exit to entry. The cap shares that edge in reverse.
      boundary.set(entry, exit)
    } else {
      // Only the rim survives. Follow it from entry to exit, including any face subdivisions.
      let index = points.indexOf(entry)
      while (points[index] !== exit) {
        const next = (index + 1) % points.length
        boundary.set(points[index]!, points[next]!)
        index = next
      }
    }
  }
  if (boundary.size) {
    const points: Vector3D[] = []
    let point = boundary.keys().next().value!
    for (let step = 0; step < boundary.size; step++) {
      points.push(point)
      point = boundary.get(point)!
    }
    if (point !== points[0] || points.length < 3) throw Error('Open fracture boundary.')
    kept.push({ points, material, cap: true })
  }
  return kept
}

export function clipCell(piece: Polygon[], site: Vector3D, sites: Vector3D[], inside: string): Shard {
  let polygons = piece
  for (const other of sites) if (other !== site) polygons = cut(polygons, site, other, inside)
  const indices = new Map<Vector3D, number>()
  function index(point: Vector3D) {
    if (!indices.has(point)) indices.set(point, indices.size)
    return indices.get(point)!
  }

  const faces: Triangle[] = []
  let moment = { x: 0, y: 0, z: 0 },
    volume = 0
  for (const { points, material, cap } of polygons) {
    // A cut through a triangulated side can leave collinear vertices on the rim.
    const fan = points.length > 3
    const origin = fan
      ? scale3D(
          points.reduce((sum, point) => add3D(sum, point)),
          1 / points.length,
        )
      : points[0]!
    const first = subtract3D(origin, site)
    for (let edge = fan ? 0 : 1; edge < (fan ? points.length : 2); edge++) {
      const start = points[edge]!,
        end = points[(edge + 1) % points.length]!
      const second = subtract3D(start, site),
        third = subtract3D(end, site)
      const weight = dot(first, cross(second, third)) / 6
      volume += weight
      moment = add3D(moment, scale3D(add3D(add3D(first, second), third), weight / 4))
      faces.push({ indices: [index(origin), index(start), index(end)], material, cap })
    }
  }
  if (!(volume > 0 && Number.isFinite(volume))) throw Error('Empty fracture cell.')
  return { vertices: [...indices.keys()], faces, centre: add3D(site, scale3D(moment, 1 / volume)), volume }
}
