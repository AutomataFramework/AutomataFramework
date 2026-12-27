import { add3D, type Vector3D } from '@automataframework/core'
import { point3D, type CompiledSectors } from '../plan-compile/compile.ts'
import { inward, stepRamp } from '../plan-compile/ramps.ts'
import { wallCorners } from './spans.ts'
export const wallThickness = 0.02
function hull(points: Vector3D[], offset: Vector3D, ground?: string) {
  return {
    shape: 'hull' as const,
    layer: 'world' as const,
    points3D: [...points, ...points.map((point) => add3D(point, offset))],
    ...(ground ? { ground } : {}),
  }
}
/**
 * Builds collision geometry from a sector layout.
 * @param plan - Compiled sector layout.
 */
export function buildColliders(plan: CompiledSectors) {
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
      if (ramp)
        bodies.push({
          id: 'ramp-' + bodies.length,
          fadeable: false,
          shapes: [hull(ramp.points, { x: 0, y: -0.05, z: 0 }, ramp.material)],
        })
    }
  }
  return { revision: plan.revision, bodies }
}
