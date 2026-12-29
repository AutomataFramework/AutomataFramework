import { length2D, normalize3D } from '@automataframework/core'
import type { CompiledSectors } from '../plan-compile/compile.ts'
import { floorAt, ceilingAt } from '../plan-compile/compile.ts'
import { wallThickness } from '../surfaces/build.ts'
import type { Point2D } from '@automataframework/3d/scene'
/**
 * Measures a named span in a compiled sector layout.
 * @param plan - Compiled sector layout.
 * @param on - Opening, floor, wall, edge or corner reference.
 */
export function measureSpan(plan: CompiledSectors, on: string) {
  if (!/^(?:(?:opening|floor|wall):[a-z][a-z0-9-]*|(?:edge|corner):[a-z][a-z0-9-]*\/\d+)$/.test(on))
    throw Error('Invalid span ' + on + '.')
  const [kind, key] = on.split(':')
  const portal = kind === 'opening' ? plan.portals.find((item) => item.id === key) : undefined
  const wallId = portal?.wallIds[0] ?? (kind === 'wall' ? key : key?.replace('/', '-'))
  const wall = kind === 'floor' ? undefined : plan.walls.find((item) => item.id === wallId)
  const sector = plan.sectors.find((item) => item.id === (kind === 'floor' ? key : wall?.sector))
  if (!sector || (kind === 'opening' && !portal)) throw Error('Missing span ' + on + '.')
  const a = portal?.a2D ?? wall?.a2D ?? sector.loop2D[0]!,
    b = portal?.b2D ?? wall?.b2D ?? sector.loop2D[1]!
  const width = length2D({ x: b[0] - a[0], y: b[1] - a[1] })
  const axis = normalize3D({ x: b[0] - a[0], y: 0, z: b[1] - a[1] })
  if (wall && (wall.b2D[0] - wall.a2D[0]) * axis.x + (wall.b2D[1] - wall.a2D[1]) * axis.z < 0) {
    axis.x *= -1
    axis.z *= -1
  }
  const middle: Point2D =
    kind === 'floor'
      ? sector.triangles[0]!.reduce<Point2D>(([x, z], p) => [x + p.point2D[0] / 3, z + p.point2D[1] / 3], [0, 0])
      : kind === 'corner'
        ? a
        : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const base = floorAt(sector, middle)
  const [sx, sz] = sector.floorSlope2D ?? [0, 0]
  const slope = portal ? 0 : sx * axis.x + sz * axis.z
  const normal = kind === 'floor' ? normalize3D({ x: -sx, y: 1, z: -sz }) : { x: -axis.z, y: 0, z: axis.x }
  const cornerOrigin = (groups: readonly { positions: readonly number[] }[]) => {
    let previous: Point2D | undefined
    for (const loop of [sector.loop2D, ...(sector.holes2D ?? [])]) {
      const index = loop.findIndex(([x, z]) => x === a[0] && z === a[1])
      if (index < 0) continue
      previous = loop.at(index - 1)
      break
    }
    if (!previous) throw Error('Missing corner ' + on + '.')
    const incoming = normalize3D({ x: a[0] - previous[0], y: 0, z: a[1] - previous[1] })
    // The sum of the inward normals projects equally onto both wall normals.
    const projection = 1 + incoming.x * axis.x + incoming.z * axis.z
    if (projection < 1e-8) throw Error('Cannot inset ' + on + '.')
    let radius = 0
    for (const { positions } of groups)
      for (let i = 0; i < positions.length; i += 3)
        radius = Math.max(radius, length2D({ x: positions[i]!, y: positions[i + 2]! }))
    const distance = (radius + 0.12) / projection
    const x = a[0] + (normal.x - incoming.z) * distance
    const z = a[1] + (normal.z + incoming.x) * distance
    return { x, y: floorAt(sector, [x, z]), z }
  }
  return {
    cornerOrigin: kind === 'corner' ? cornerOrigin : undefined,
    width,
    height: portal?.height ?? ceilingAt(sector, middle) - base,
    sill: (portal?.bottom ?? base) - base,
    wallThickness,
    slope,
    normal,
    axis,
    region: sector.region,
    origin: { x: middle[0], y: portal?.bottom ?? base, z: middle[1] },
    kind,
    portal,
  }
}
