import { length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { crossProduct2D as cross, loopEdges2D as edges, type Point2D } from '@automataframework/3d/scene'
import { floorAt, ceilingAt, point3D, type CompiledSectors } from '../plan-compile/compile.ts'
import { surfaceSpans } from '../surfaces/spans.ts'
import { stepRamp } from '../plan-compile/ramps.ts'

function centre(points: Point2D[]): Point2D {
  return [
    points.reduce((sum, p) => sum + p[0], 0) / points.length,
    points.reduce((sum, p) => sum + p[1], 0) / points.length,
  ]
}
type Clearance = { width: number; height: number }
/**
 * Builds world data from compiled sectors and portal states.
 * @param plan - Compiled sector layout.
 * @param closedDoors - Initially closed door IDs.
 */
export function buildWorld(plan: CompiledSectors, closedDoors: readonly string[] = []) {
  const { owners } = surfaceSpans(plan)
  const positions = new Map<string, Vector3D>()
  const costs = new Map<string, number>()
  const links: { from: string; to: string; cost: number; blocker?: string }[] = []
  const clearances: Clearance[] = []
  function link(from: string, to: string, clearance: Clearance, blocker?: string) {
    const distance = length3D(subtract3D(positions.get(from)!, positions.get(to)!))
    const cost = costs.get(from) ?? costs.get(to) ?? 1
    links.push({ from, to, cost: Math.max(1, Math.round(10 * distance * cost)), ...(blocker ? { blocker } : {}) })
    clearances.push(clearance)
  }
  const sectors = plan.sectors.map((sector) => ({
    ...sector,
    floorOwner: owners[sector.id + '-floor']!,
    ceilingOwner: owners[sector.id + '-ceiling'],
  }))
  const navigationLinks3D = sectors.flatMap(({ components }) =>
    components?.navigationLink3D ? [components.navigationLink3D] : [],
  )
  const walls = plan.walls.map((wall) => ({ ...wall, owner: owners[wall.id]! }))
  const portals = plan.portals.map((portal) => ({
    ...portal,
    position3D: point3D(centre([portal.a2D, portal.b2D]), portal.bottom),
    clearance: { width: portal.width, height: portal.height },
    ...(portal.kind === 'door' ? { door: { closed: closedDoors.includes(portal.id) } } : {}),
  }))
  const entrances = new Map<string, string>()
  for (const sector of sectors.filter((item) => item.walkable)) {
    const { id, loop2D, triangles } = sector
    const convex =
      !sector.holes2D?.length &&
      edges(loop2D).every(([a, b], index) => cross(a, b, loop2D[(index + 2) % loop2D.length]!) >= 0)
    const cells = convex ? [loop2D] : triangles.map((triangle) => triangle.map((vertex) => vertex.point2D))
    const seams = new Map<string, string>()
    const cellId = (index: number) => (index === 0 ? id : id + ':cell:' + index)
    function place(name: string, point: Point2D) {
      const tag = sector.components?.navigation3D
      if (typeof tag === 'number') costs.set(name, tag)
      positions.set(name, point3D(point, floorAt(sector, point)))
    }
    for (const [index, cell] of cells.entries()) {
      const name = cellId(index)
      place(name, centre(cell))
      if (convex) continue
      for (const [a, b] of edges(cell)) {
        const other = seams.get(JSON.stringify([b, a]))
        if (!other) {
          seams.set(JSON.stringify([a, b]), name)
          continue
        }
        const seam = id + ':seam:' + positions.size
        place(seam, centre([a, b]))
        const clearance = {
          width: length3D(subtract3D(point3D(a, 0), point3D(b, 0))),
          height: Math.min(...[a, b].map((p) => ceilingAt(sector, p) - floorAt(sector, p))),
        }
        link(other, seam, clearance)
        link(seam, name, clearance)
      }
    }
    for (const portal of portals.filter((item) => item.walkable && (item.from === id || item.to === id))) {
      const ramp = stepRamp(plan, portal, id)
      const target = ramp ? centre(ramp.foot.map((p) => [p.x, p.z])) : centre([portal.a2D, portal.b2D])
      const index = cells.findIndex((cell) => edges(cell).every(([a, b]) => cross(a, b, target) >= -1e-9))
      if (index < 0) throw new Error('The ramp leaves ' + id)
      let entry = cellId(index)
      if (ramp) {
        const foot = id + ':ramp:' + portal.id
        place(foot, target)
        link(entry, foot, portal.clearance)
        entry = foot
      }
      entrances.set(id + ':' + portal.id, entry)
    }
  }
  const blockers: { id: string; closed: boolean }[] = []
  for (const portal of portals.filter((item) => item.walkable)) {
    const { id, from, to, door, clearance } = portal
    const name = positions.has(id) ? 'portal:' + id : id
    positions.set(name, portal.position3D)
    if (door) blockers.push({ id, closed: door.closed })
    link(entrances.get(from + ':' + id)!, name, clearance, door ? id : undefined)
    link(name, entrances.get(to + ':' + id)!, clearance, door ? id : undefined)
  }
  const places = [...positions].map(([id, { x, z }]) => ({ id, position2D: { x, y: z } }))
  const paths = {
    format: 1 as const,
    id: plan.id + '-paths',
    kind: 'paths' as const,
    blockers,
    graph: { places, edges: links },
  }
  const lightAreas = plan.regions.map((region) => ({
    id: region.id,
    sectors: region.sectors,
    lightArea3D: { lighting: region.id },
  }))
  const { id, start, reach, regions, routes, revision, stations } = plan
  return {
    id,
    start,
    reach,
    regions,
    routes,
    revision,
    ...(plan.bake && { bake: plan.bake }),
    stations,
    sectors,
    walls,
    owners,
    portals,
    lightAreas,
    paths,
    ...(navigationLinks3D.length && { navigationLinks3D }),
    positions3D: [...positions.values()],
    clearances,
  }
}
