import type { Path, Vector3D } from '@automataframework/core'
import { vec3, type Vec3 } from 'math'
import { geometry } from 'navcat'
import type { CompiledSectors3D } from './compile.ts'
import { stepRamp } from './ramps.ts'

type Triangle = [Vec3, Vec3, Vec3]
export function coordinates({ x, y, z }: Vector3D): Vec3 {
  return [x, y, z]
}

export function walkableGround3D(plan: CompiledSectors3D) {
  const ground: Triangle[] = []
  for (const sector of plan.sectors) {
    if (!sector.walkable) continue
    for (const triangle of sector.triangles) {
      const points = triangle.map(({ point2D: [x, z], floor }): Vec3 => [x, floor, z])
      ground.push([points[2]!, points[1]!, points[0]!])
    }
  }
  for (const portal of plan.portals) {
    if (!portal.walkable || portal.kind !== 'step') continue
    for (const id of [portal.from, portal.to]) {
      const ramp = stepRamp(plan, portal, id)
      if (!ramp) continue
      const [a, b, c, d] = ramp.points.map(coordinates)
      ground.push([a!, b!, c!], [c!, b!, d!])
    }
  }
  return ground
}

const difference = (end: Vec3, start: Vec3) => vec3.subtract(vec3.create(), end, start)

function distanceToTriangle(point: Vec3, [a, b, c]: Triangle) {
  const normal = vec3.cross(vec3.create(), difference(b, a), difference(c, a))
  function inside(start: Vec3, end: Vec3) {
    const side = vec3.cross(vec3.create(), difference(end, start), difference(point, start))
    return vec3.dot(side, normal) >= 0
  }
  if (inside(a, b) && inside(b, c) && inside(c, a))
    return Math.abs(vec3.dot(difference(point, a), normal)) / vec3.length(normal)
  // navcat returns squared distances to the finite edges.
  return Math.sqrt(
    Math.min(
      geometry.distancePtSeg(point, a, b),
      geometry.distancePtSeg(point, b, c),
      geometry.distancePtSeg(point, c, a),
    ),
  )
}

export function checkNavigationLinks3D(
  plan: CompiledSectors3D,
  issue: (path: Path, message: string, fix: string) => void,
) {
  let ground: Triangle[] | undefined
  for (const [index, sector] of plan.sectors.entries()) {
    const link = sector.components?.navigationLink3D
    if (!link) continue
    const path = ['sectors', index, 'components', 'navigationLink3D']
    if (vec3.distance(link.from3D, link.to3D) === 0)
      issue(path, 'A navigation link joins a place to itself.', 'Choose two different ends.')
    ground ??= walkableGround3D(plan)
    for (const end of ['from3D', 'to3D'] as const) {
      let distance = Infinity
      for (const triangle of ground) distance = Math.min(distance, distanceToTriangle(link[end], triangle))
      if (distance > 0.5)
        issue(
          [...path, end],
          sector.id + ' ' + end + ' is ' + distance + ' metres from walkable ground.',
          'Move this end within 0.5 metres of walkable ground.',
        )
    }
  }
}
