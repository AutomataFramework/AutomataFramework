import { floorAt } from './compile.ts'
import {
  insideLoop2D as insideLoop,
  loopsMeet2D as loopsMeet,
  type Point2D,
  type SectorsPlan3D,
} from '@automataframework/3d/scene'
export function sectorOf(plan: Pick<SectorsPlan3D, 'sectors'>, name: string) {
  const sector = plan.sectors.find((item) => item.id === name)
  if (!sector) throw Error('Missing sector ' + name + '.')
  return sector
}
export function checkFootprint(
  plan: Pick<SectorsPlan3D, 'sectors'>,
  item: NonNullable<SectorsPlan3D['assets']>[number],
  { size, camera, class: kind }: { size: [number, number, number]; camera: string | null; class: string },
) {
  const sector = sectorOf(plan, item.sector)
  const [width, , depth] = size
  const [x, depthAt] = item.position2D
  const angle = ((item.turn ?? 0) * Math.PI) / 180
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const corner = (a: number, b: number): Point2D => [x + (a * c + b * s) / 2, depthAt + (b * c - a * s) / 2]
  const corners = [corner(-width, -depth), corner(width, -depth), corner(width, depth), corner(-width, depth)]
  if (
    !insideLoop(sector.loop2D, corners[0]!) ||
    loopsMeet(corners, sector.loop2D) ||
    sector.holes2D?.some(
      (hole) => insideLoop(hole, item.position2D) || insideLoop(corners, hole[0]!) || loopsMeet(hole, corners),
    )
  )
    throw Error('Move ' + item.id + ' inside ' + sector.id + ' and clear of walls and holes.')
  const point = item.position3D
  if (
    (item.class !== undefined && item.class !== kind) ||
    (item.camera !== undefined && item.camera !== camera) ||
    (point && (point[0] !== x || point[2] !== depthAt || point[1] !== floorAt(sector, item.position2D)))
  )
    throw Error('Place ' + item.id + ' again to match its model and floor.')
  return [x, floorAt(sector, item.position2D), depthAt] as [number, number, number]
}
