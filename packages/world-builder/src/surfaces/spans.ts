import type { SurfaceSpan3D } from './types.ts'
import { normalize3D, cross, dot, subtract3D, type Vector3D } from '@automataframework/core'
import { point3D, type CompiledSectors } from '../plan-compile/compile.ts'
import type { Sector } from '@automataframework/3d/scene'
import { resolveCoplanar, type StaticPiece } from '../coplanar/resolve.ts'
import { unwrapLightmaps } from './pack.ts'
import { subdivide } from './subdivide.ts'
import { writeShell } from './write.ts'

export function wallCorners({
  a2D,
  b2D,
  bottomA,
  bottomB,
  topA,
  topB,
}: CompiledSectors['walls'][number]['spans'][number]) {
  return [point3D(a2D, bottomA), point3D(b2D, bottomB), point3D(b2D, topB), point3D(a2D, topA)]
}
function make(
  id: string,
  owner: number,
  sector: Sector,
  surface: Sector['surfaces']['floor'],
  points: Vector3D[],
  axis: Vector3D,
): SurfaceSpan3D {
  const normal = normalize3D(cross(subtract3D(points[1]!, points[0]!), subtract3D(points[2]!, points[0]!)))
  const uv = points.flatMap((point) => (normal.y === 0 ? [dot(point, axis), point.y] : [point.x, point.z]))
  return {
    id,
    owner,
    region: sector.region,
    material: surface.material,
    condition: surface.condition ?? 'pristine',
    points,
    normal,
    uv,
  }
}
/**
 * Derives surface spans and owner IDs from sectors.
 * @param plan - Compiled sector layout.
 */
export function surfaceSpans(plan: CompiledSectors) {
  const owners: Record<string, number> = {}
  let next = 1
  function owner(id: string) {
    if (next > 65535) throw new Error('Too many shell owners.')
    return (owners[id] = next++)
  }
  const spans: SurfaceSpan3D[] = []
  for (const sector of plan.sectors) {
    for (const side of ['floor', 'ceiling'] as const) {
      const surface = sector.surfaces[side]
      if (!surface) continue
      const id = sector.id + '-' + side
      const points = sector.triangles.flatMap((triangle) => {
        const vertices = triangle.map((vertex) => point3D(vertex.point2D, vertex[side]))
        return side === 'floor' ? vertices.toReversed() : vertices
      })
      spans.push(make(id, owner(id), sector, surface, points, { x: 1, y: 0, z: 0 }))
    }
  }
  for (const wall of plan.walls) {
    const sector = plan.sectors.find((item) => item.id === wall.sector)!
    const number = owner(wall.id)
    const axis = normalize3D(subtract3D(point3D(wall.b2D, 0), point3D(wall.a2D, 0)))
    for (const [index, span] of wall.spans.entries()) {
      const [a, b, c, d] = wallCorners(span)
      const points: Vector3D[] = []
      function fan(origin: Vector3D, bottom: Vector3D, levels: number[], top: Vector3D) {
        let previous = bottom
        for (const point of [...levels.map((y) => ({ ...bottom, y })), top]) {
          if (point.y !== previous.y) points.push(origin, previous, point)
          previous = point
        }
      }
      fan(a!, b!, span.levelsB, c!)
      fan(c!, d!, span.levelsA.toReversed(), a!)
      spans.push(make(wall.id + '-' + index, number, sector, sector.surfaces.walls, points, axis))
    }
  }
  return { owners, spans }
}
/**
 * Builds surface geometry with lightmap coordinates.
 * @param plan - Compiled sector layout.
 * @param far - Regions treated as distant.
 * @param pieces - Static placement IDs and world-space triangle meshes that can cover shell faces.
 */
export function buildSurfaces(plan: CompiledSectors, far: readonly string[] = [], pieces: readonly StaticPiece[] = []) {
  const { owners, spans: source } = surfaceSpans(plan)
  const spans = plan.bake?.coplanarCull === true ? resolveCoplanar(source, pieces) : source
  if (plan.bake?.cornerOcclusion) {
    for (const span of spans) {
      span.points = subdivide(span.points)
      const { x, y, z } = span.normal
      span.uv = span.points.flatMap((point) => (y === 0 ? [point.x * z - point.z * x, point.y] : [point.x, point.z]))
    }
  }
  const layout = unwrapLightmaps(spans, far)
  const charts = new Map(
    layout.atlases.flatMap((atlas) => atlas.charts.map((chart) => [chart.id, chart.lightmapUV] as const)),
  )
  return { ...layout, owners, shell: writeShell(spans, charts, owners) }
}
