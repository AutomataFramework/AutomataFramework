import { normalize3D } from '@automataframework/core'
import type { Point2D } from '@automataframework/3d/scene'
import { floorAt, point3D, type CompiledSectors3D } from './compile.ts'

type Portal = CompiledSectors3D['portals'][number]
export function inward(a: Point2D, b: Point2D) {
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
    points: [...foot, point3D(a2D, bottom), point3D(b2D, bottom)],
    material: sector.surfaces.floor.material,
  }
}
