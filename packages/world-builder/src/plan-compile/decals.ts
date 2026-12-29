import { length2D, normalize3D } from '@automataframework/core'
import type { CompiledSectors } from './compile.ts'
import { floorAt, ceilingAt } from './compile.ts'
import {
  crossProduct2D as cross,
  insideLoop2D as insideLoop,
  loopEdges2D as edges,
  onSegment2D as onSegment,
  loopsMeet2D as loopsMeet,
  type Point2D,
} from '@automataframework/3d/scene'
/**
 * Builds decal geometry on named surfaces.
 * @param plan - Compiled sector layout.
 * @param owners - Picking IDs by surface.
 * @param pictures - Picture references.
 */
export function decalSpans(plan: CompiledSectors, owners: Record<string, number>, pictures: Record<string, string>) {
  return plan.decals.map(({ id, on, picture, at2D, size2D, turn = 0 }) => {
    if (!['sign', 'decal'].includes(pictures[picture] ?? '')) throw Error(id + ' needs a sign or decal picture.')
    if (!/^(wall|floor|opening):[a-z][a-z0-9-]*$/.test(on)) throw Error(id + ' needs a wall, floor or opening.')
    const [kind, key] = on.split(':')
    const portal = kind === 'opening' ? plan.portals.find((p) => p.id === key) : undefined
    const wall = plan.walls.find((w) => w.id === (portal?.wallIds[0] ?? key))
    const sector = plan.sectors.find((s) => s.id === (kind === 'floor' ? key : wall?.sector))
    if (!sector || !(kind === 'floor' || (kind === 'wall' && wall) || portal))
      throw Error(id + ' needs a wall, floor or opening.')
    const angle = (turn * Math.PI) / 180,
      c = Math.cos(angle),
      s = Math.sin(angle)
    const corners: Point2D[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map((pair) => {
      const x = (pair[0]! * size2D[0]) / 2,
        y = (pair[1]! * size2D[1]) / 2
      return [at2D[0] + x * c - y * s, at2D[1] + x * s + y * c]
    })
    function refuse() {
      throw Error(id + ' hangs off ' + on + '.')
    }
    const floor = kind === 'floor'
    const [sx, sz] = sector.floorSlope2D ?? [0, 0]
    const a = portal?.a2D ?? wall?.a2D ?? sector.loop2D[0]!,
      b = portal?.b2D ?? wall?.b2D ?? sector.loop2D[1]!
    const length = length2D({ x: b[0] - a[0], y: b[1] - a[1] }),
      dx = (b[0] - a[0]) / length,
      dz = (b[1] - a[1]) / length
    const side = wall && dx * (wall.b2D[0] - wall.a2D[0]) + dz * (wall.b2D[1] - wall.a2D[1]) < 0 ? -1 : 1
    const normal = floor ? normalize3D({ x: -sx, y: 1, z: -sz }) : { x: -dz * side, y: 0, z: dx * side }
    const base = portal?.bottom ?? floorAt(sector, a)
    const points = corners.map(([u, v]) => {
      const p: Point2D = floor ? [a[0] + u, a[1] + v] : [a[0] + u * dx, a[1] + u * dz]
      const y = floor ? floorAt(sector, p) : base + v
      if (
        floor
          ? !insideLoop(sector.loop2D, p) && !edges(sector.loop2D).some(([l, r]) => onSegment(l, r, p))
          : u < 0 ||
            u > length ||
            y < (portal?.bottom ?? floorAt(sector, p)) ||
            y > (portal?.top ?? ceilingAt(sector, p))
      )
        refuse()
      return { x: p[0] + normal.x * 0.002, y: y + normal.y * 0.002, z: p[1] + normal.z * 0.002 }
    })
    if (floor) {
      const quad: Point2D[] = corners.map(([x, z]) => [x + a[0], z + a[1]])
      if (
        sector.holes2D?.some((h) => loopsMeet(h, quad) || insideLoop(h, quad[0]!) || insideLoop(quad, h[0]!)) ||
        sector.loop2D.some((p) => insideLoop(quad, p)) ||
        edges(quad).some(([l, r]) =>
          edges(sector.loop2D).some(
            ([start, end]) =>
              cross(l, r, start) * cross(l, r, end) < 0 && cross(start, end, l) * cross(start, end, r) < 0,
          ),
        )
      )
        refuse()
    } else if (!portal) {
      const along = ([x, z]: Point2D) => (x - a[0]) * dx + (z - a[1]) * dz
      for (const hole of plan.portals.filter((p) => p.wallIds.includes(wall!.id))) {
        const l = along(hole.a2D),
          r = along(hole.b2D),
          lo = hole.bottom - base,
          hi = hole.top - base
        const rect: Point2D[] = [
          [l, lo],
          [r, lo],
          [r, hi],
          [l, hi],
        ]
        if (loopsMeet(rect, corners) || insideLoop(rect, corners[0]!) || insideLoop(corners, rect[0]!))
          throw Error(id + ' covers opening ' + hole.id + '.')
      }
    }
    const order = floor || side < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]
    return {
      id,
      region: sector.region,
      owner: owners[floor ? sector.id + '-floor' : wall!.id]!,
      material: 'decal-' + picture,
      condition: 'pristine' as const,
      normal,
      points: order.map((i) => points[i]!),
      uv: order.flatMap((i) => [Number(i === 1 || i === 2), Number(i >= 2)]),
    }
  })
}
