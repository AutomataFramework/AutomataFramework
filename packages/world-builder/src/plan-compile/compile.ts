import { length2D } from '@automataframework/core'
import { bakeDigest } from '@automataframework/3d/bake'
import {
  loopEdges2D as edges,
  onSegment2D as onSegment,
  crossProduct2D as cross,
  type Point2D,
  type Sector,
  type SectorsPlan,
  type Opening,
} from '@automataframework/3d/scene'
import { heightAt2D, type Triangle2D } from '../plan/polygon-geometry.ts'

/** Describes the checked geometry of a sector layout. */
export type CompiledSectors = Omit<ReturnType<typeof buildShell>, 'failures'> & {
  sectors: ReturnType<typeof meshSector>[]
}

export function point3D([x, z]: Point2D, y: number) {
  return { x, y, z }
}

export const standingHeight = 1.2 + 0.5
export function floorAt(sector: Sector, p: Point2D) {
  return heightAt2D(sector.floor, sector.floorSlope2D, sector.loop2D[0]!, p)
}
export function ceilingAt(sector: Sector, p: Point2D) {
  return heightAt2D(sector.ceiling, sector.ceilingSlope2D, sector.loop2D[0]!, p)
}
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, item]) => [key, canonical(item)]),
    )
  return value
}
type Cut = { left: Point2D; right: Point2D; start: number; end: number; bottom: number; top: number }
type Edge = { id: string; sector: Sector; a2D: Point2D; b2D: Point2D; cuts: Cut[] }
function distance(a: Point2D, b: Point2D) {
  return length2D({ x: a[0] - b[0], y: a[1] - b[1] })
}
function shares(first: Edge, other: Edge) {
  const { a2D: a, b2D: b } = first,
    { a2D: c, b2D: d } = other
  if (first.sector === other.sector || Math.abs(cross(a, b, c)) >= 1e-10 || Math.abs(cross(a, b, d)) >= 1e-10)
    return false
  const axis = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1
  return a[axis] < b[axis]
    ? d[axis] < c[axis] && c[axis] > a[axis] && d[axis] < b[axis]
    : d[axis] > c[axis] && d[axis] > b[axis] && c[axis] < a[axis]
}
function split({ sector, a2D, b2D, cuts }: Edge) {
  const length = distance(a2D, b2D)
  const columns = new Map<number, Point2D>([
    [0, a2D],
    [length, b2D],
  ])
  for (const cut of cuts) {
    columns.set(cut.start, cut.left)
    columns.set(cut.end, cut.right)
  }
  // Keep the collision hulls and lightmap charts intact. Split the two
  // vertical sides independently so sloping floors can end in a wedge.
  function levels(offset: number, bottom: number, top: number) {
    const heights = cuts.flatMap((c) => (c.start === offset || c.end === offset ? [c.bottom, c.top] : []))
    return [...new Set(heights)].filter((y) => y > bottom && y < top).toSorted((a, b) => a - b)
  }
  const stops = [...columns.keys()].toSorted((a, b) => a - b)
  const spans = []
  for (const [index, start] of stops.slice(0, -1).entries()) {
    const end = stops[index + 1]!
    const a = columns.get(start)!,
      b = columns.get(end)!
    let bottomA = floorAt(sector, a),
      bottomB = floorAt(sector, b)
    function span(topA: number, topB: number) {
      return {
        a2D: a,
        b2D: b,
        bottomA,
        bottomB,
        topA,
        topB,
        levelsA: levels(start, bottomA, topA),
        levelsB: levels(end, bottomB, topB),
      }
    }
    for (const cut of cuts
      .filter((c) => c.start <= start && c.end >= end)
      .toSorted((lower, upper) => lower.bottom - upper.bottom)) {
      if (cut.bottom > bottomA || cut.bottom > bottomB) spans.push(span(cut.bottom, cut.bottom))
      bottomA = bottomB = cut.top
    }
    const topA = ceilingAt(sector, a),
      topB = ceilingAt(sector, b)
    if (topA > bottomA || topB > bottomB) spans.push(span(topA, topB))
  }
  return spans
}
function place(opening: Opening, walls: Edge[]) {
  const { a2D, b2D, height, sill = 0, kind } = opening
  const find = (id: string) =>
    walls.find((w) => w.sector.id === id && onSegment(w.a2D, w.b2D, a2D) && onSegment(w.a2D, w.b2D, b2D))
  const from = find(opening.from),
    to = find(opening.to)
  const width = distance(a2D, b2D)
  if (!from || !to || !width || !shares(from, to)) return 'wall'
  const ends = [from, to].flatMap((w) =>
    [a2D, b2D].map((p) => ({ floor: floorAt(w.sector, p), ceiling: ceilingAt(w.sector, p) })),
  )
  const bottom = Math.max(...ends.map((p) => p.floor)) + sill
  const top = bottom + height
  if (ends.some((p) => top > p.ceiling)) return 'ceiling'
  const cuts = [from, to].map((w) => {
    const a = distance(w.a2D, a2D),
      b = distance(w.a2D, b2D)
    return {
      left: a < b ? a2D : b2D,
      right: a < b ? b2D : a2D,
      start: Math.min(a, b),
      end: Math.max(a, b),
      bottom,
      top,
    }
  })
  if (
    [from, to].some((wall, index) =>
      wall.cuts.some(
        (c) => c.start < cuts[index]!.end && c.end > cuts[index]!.start && c.bottom < top && c.top > bottom,
      ),
    )
  )
    return 'overlap'
  from.cuts.push(cuts[0]!)
  to.cuts.push(cuts[1]!)
  const walkable =
    from.sector.walkable &&
    to.sector.walkable &&
    ['door', 'open', 'step'].includes(kind) &&
    width >= 0.6 &&
    height >= standingHeight &&
    (kind === 'step' || ends.every((p) => bottom - p.floor <= 0.5))
  return {
    ...opening,
    wallIds: [from.id, to.id],
    bottom,
    top,
    width,
    walkable,
    fade: opening.fade ?? kind === 'partition',
  }
}
export function buildShell(plan: SectorsPlan) {
  const edgesBySector: Edge[] = plan.sectors.flatMap((sector) =>
    [sector.loop2D, ...(sector.holes2D ?? [])]
      .flatMap(edges)
      .map(([a2D, b2D], index) => ({ id: sector.id + '-' + index, sector, a2D, b2D, cuts: [] })),
  )
  const portals: Exclude<ReturnType<typeof place>, string>[] = []
  const failures = []
  for (const [index, opening] of plan.openings.entries()) {
    const result = place(opening, edgesBySector)
    if (typeof result === 'string') failures.push({ index, reason: result })
    else portals.push(result)
  }
  const walls = edgesBySector.map((edge) => ({
    id: edge.id,
    sector: edge.sector.id,
    a2D: edge.a2D,
    b2D: edge.b2D,
    fade: edge.sector.surfaces.walls.fade ?? false,
    sharedWith: edgesBySector.filter((other) => shares(edge, other)).map((other) => other.id),
    spans: split(edge),
  }))
  const regions = [...new Set(plan.sectors.map((s) => s.region))].map((id) => {
    const sectors = plan.sectors.filter((s) => s.region === id).map((s) => s.id)
    const neighbours = new Set(
      portals.flatMap((p) => (sectors.includes(p.from) || sectors.includes(p.to) ? [p.from, p.to] : [])),
    )
    return {
      id,
      sectors,
      dependencies: [
        ...new Set(plan.sectors.filter((s) => neighbours.has(s.id) && s.region !== id).map((s) => s.region)),
      ],
    }
  })
  const routes = new Map([[plan.start, [plan.start]]])
  for (const [id, path] of routes) {
    for (const portal of portals) {
      if (!portal.walkable) continue
      const next = portal.from === id ? portal.to : portal.to === id ? portal.from : undefined
      if (next && !routes.has(next)) routes.set(next, [...path, next])
    }
  }
  const { navigationMesh, ...geometry } = plan
  const revision = bakeDigest(JSON.stringify(canonical(geometry)))
  return {
    id: plan.id,
    ...((plan.bake?.cornerOcclusion || plan.bake?.tintedShadows) && { bake: plan.bake }),
    ...(navigationMesh && { navigationMesh }),
    ...(plan.palette && { palette: plan.palette }),
    start: plan.start,
    reach: plan.reach,
    seed: plan.seed,
    assets: plan.assets ?? [],
    splats: plan.splats ?? [],
    anatomy: plan.anatomy ?? [],
    decals: plan.decals ?? [],
    stations: plan.stations ?? [],
    failures,
    walls,
    regions,
    portals,
    routes: Object.fromEntries(routes),
    revision,
  }
}
export function meshSector(sector: Sector, pieces: Triangle2D[]) {
  const triangles = pieces.map((triangle) =>
    triangle.map((point2D) => ({ point2D, floor: floorAt(sector, point2D), ceiling: ceilingAt(sector, point2D) })),
  )
  return { ...sector, triangles }
}

export function splitPerimeter(sector: Sector, portals: ReturnType<typeof buildShell>['portals']) {
  const corners = portals.flatMap((p) => (p.from === sector.id || p.to === sector.id ? [p.a2D, p.b2D] : []))
  function divide(loop: Point2D[]) {
    return edges(loop).flatMap(([a, b]) => {
      const points = new Map<number, Point2D>([[0, a]])
      for (const p of corners) if (onSegment(a, b, p) && distance(b, p) > 0) points.set(distance(a, p), p)
      return [...points].toSorted(([x], [y]) => x - y).map(([, point]) => point)
    })
  }
  return { loop2D: divide(sector.loop2D), holes2D: sector.holes2D?.map(divide) }
}
