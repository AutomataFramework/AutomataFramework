import { normalize3D, cross3D, dot3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { CompiledSectors3D } from '../plan-check/check.ts'
import type { Sector3D } from '../plan-schema/schema.ts'
import type { Point2D } from '../plan-schema/loops.ts'
import { unwrapLightmaps3D } from '../lightmap-unwrap/pack.ts'
import { writeShell } from './write.ts'

export function point3D([x, z]: Point2D, y: number) {
  return { x, y, z }
}
export function wallCorners({
  a2D,
  b2D,
  bottomA,
  bottomB,
  topA,
  topB,
}: CompiledSectors3D['walls'][number]['spans'][number]) {
  return [point3D(a2D, bottomA), point3D(b2D, bottomB), point3D(b2D, topB), point3D(a2D, topA)]
}
function make(
  id: string,
  owner: number,
  sector: Sector3D,
  surface: Sector3D['surfaces']['floor'],
  points: Vector3D[],
  axis: Vector3D,
) {
  const normal = normalize3D(cross3D(subtract3D(points[1]!, points[0]!), subtract3D(points[2]!, points[0]!)))
  const vertical = cross3D(normal, axis)
  const uv = points.flatMap((point) => [dot3D(point, axis), dot3D(point, vertical)])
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
export function surfaceSpans3D(plan: CompiledSectors3D) {
  const owners: Record<string, number> = {}
  let next = 1
  function owner(id: string) {
    if (next > 65535) throw new Error('Too many shell owners.')
    return (owners[id] = next++)
  }
  const spans: ReturnType<typeof make>[] = []
  for (const sector of plan.sectors) {
    for (const side of ['floor', 'ceiling'] as const) {
      const surface = sector.surfaces[side]
      if (!surface) continue
      const id = sector.id + '-' + side
      const points = sector.triangles.flatMap((triangle) => {
        const vertices = triangle.map((vertex) => point3D(vertex.point2D, vertex[side]))
        return side === 'floor' ? vertices.toReversed() : vertices
      })
      const slope = side === 'floor' ? sector.floorSlope2D : sector.ceilingSlope2D
      spans.push(make(id, owner(id), sector, surface, points, normalize3D({ x: 1, y: slope?.[0] ?? 0, z: 0 })))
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
export function buildSurfaces3D(plan: CompiledSectors3D, far: readonly string[] = []) {
  const { owners, spans } = surfaceSpans3D(plan)
  const layout = unwrapLightmaps3D(spans, far)
  const charts = new Map(
    layout.atlases.flatMap((atlas) => atlas.charts.map((chart) => [chart.id, chart.lightmapUV] as const)),
  )
  return { ...layout, owners, shell: writeShell(spans, charts, owners) }
}
