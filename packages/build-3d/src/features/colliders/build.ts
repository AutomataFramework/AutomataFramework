import { add3D, normalize3D, type Vector3D } from '@automataframework/core'
import type { CompiledSectors3D } from '../plan-check/check.ts'
import { floorAt } from '../plan-compile/compile.ts'
import { point3D, wallCorners } from '../surfaces/spans.ts'
import type { Point2D } from '@automataframework/3d/scene'
export const wallThickness = 0.02
type Portal = CompiledSectors3D['portals'][number]
function hull(points: Vector3D[], offset: Vector3D, ground?: string) {
  return {
    shape: 'hull' as const,
    layer: 'world' as const,
    points3D: [...points, ...points.map((point) => add3D(point, offset))],
    ...(ground ? { ground } : {}),
  }
}
function inward(a: Point2D, b: Point2D) {
  return normalize3D({ x: a[1] - b[1], y: 0, z: b[0] - a[0] })
}
export function stepRamp(plan: CompiledSectors3D, portal: Portal, id: string) {
  const sector = plan.sectors.find((item) => item.id === id)!
  const wall = plan.walls.find((item) => item.sector === id && portal.wallIds.includes(item.id))!
  const { a2D, b2D, bottom } = portal
  const rise = bottom - Math.min(floorAt(sector, a2D), floorAt(sector, b2D))
  if (portal.kind !== 'step' || rise <= 0) return
  const { x, z } = inward(wall.a2D, wall.b2D)
  const run = rise * 2
  const foot = [a2D, b2D].map(([u, v]) => {
    const point: Point2D = [u + x * run, v + z * run]
    return point3D(point, floorAt(sector, point))
  })
  return {
    foot,
    shape: hull(
      [...foot, point3D(a2D, bottom), point3D(b2D, bottom)],
      { x: 0, y: -0.05, z: 0 },
      sector.surfaces.floor.material,
    ),
  }
}
export function buildColliders3D(plan: CompiledSectors3D) {
  const bodies: { id: string; fadeable: boolean; shapes: ReturnType<typeof hull>[] }[] = []
  for (const sector of plan.sectors) {
    for (const side of ['floor', 'ceiling'] as const) {
      if (!sector.surfaces[side]) continue
      const shapes = sector.triangles.map((triangle) =>
        hull(
          triangle.map((vertex) => point3D(vertex.point2D, vertex[side])),
          { x: 0, y: side === 'floor' ? -0.05 : 0.05, z: 0 },
          side === 'floor' ? sector.surfaces.floor.material : undefined,
        ),
      )
      bodies.push({ id: sector.id + '-' + side, fadeable: false, shapes })
    }
  }
  for (const wall of plan.walls) {
    const { x, z } = inward(wall.a2D, wall.b2D)
    const fadeable = wall.fade || plan.portals.some((portal) => portal.fade && portal.wallIds.includes(wall.id))
    const shapes = wall.spans.map((span) =>
      hull(wallCorners(span), { x: -x * wallThickness, y: 0, z: -z * wallThickness }),
    )
    if (shapes.length) bodies.push({ id: wall.id, fadeable, shapes })
  }
  for (const portal of plan.portals) {
    if (portal.kind !== 'step') continue
    for (const id of [portal.from, portal.to]) {
      const ramp = stepRamp(plan, portal, id)
      if (ramp) bodies.push({ id: 'ramp-' + bodies.length, fadeable: false, shapes: [ramp.shape] })
    }
  }
  return { revision: plan.revision, bodies }
}
