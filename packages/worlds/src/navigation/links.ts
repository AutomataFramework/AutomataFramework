import type { navigationLink } from '@automataframework/3d/scene'
import { distance3D, lerp, ticksFromSeconds, ticksPerSecond, type Vector3D } from '@automataframework/core'
import type { z } from 'zod'
import { polygonsOf, snap } from './polygons.ts'

type NavigationLink = z.infer<typeof navigationLink>
/** A move between two connected surfaces. */
export type LinkType = NavigationLink['type']
/** Restrict the moves a route can take. Refusal overrides permission. */
export type PathFlags = {
  readonly allow?: readonly LinkType[]
  readonly refuse?: readonly LinkType[]
  /** Zero-based indices in the links passed to readNavigation. Requery when doors change. */
  readonly closedLinks?: readonly number[]
}
/** A walk to a corner or a directed crossing of a scene link. */
export type PathStep =
  | { readonly kind: 'walk'; readonly to3D: Vector3D }
  | { readonly kind: LinkType; readonly from3D: Vector3D; readonly to3D: Vector3D; readonly cost: number }

export type Portal = { left: Vector3D; right: Vector3D }
export type Edge = { index: number } & (Portal | { linkIndex?: number; link: Exclude<PathStep, { kind: 'walk' }> })
/** Polygons, directed edges and indices of scene links outside the mesh's reach. */
export type NavigationRoutes = {
  readonly polygons: readonly (readonly Vector3D[])[]
  readonly edges: readonly (readonly Edge[])[]
  readonly unattached: readonly number[]
}

const key = ({ x, y, z }: Vector3D) => [x, y, z].join(',')

function neighbours(polygons: Vector3D[][]) {
  const edges: Edge[][] = polygons.map(() => [])
  const shared = new Map<string, number>()
  for (const [index, polygon] of polygons.entries()) {
    for (const [corner, left] of polygon.entries()) {
      const right = polygon[(corner + 1) % polygon.length]!
      const other = shared.get(key(right) + '/' + key(left))
      if (other === undefined) shared.set(key(left) + '/' + key(right), index)
      else {
        edges[index]!.push({ index: other, left, right })
        edges[other]!.push({ index, left: right, right: left })
      }
    }
  }
  return edges
}

/**
 * Connect shared polygon edges and snap directed links within half a metre.
 * @param file - Parsed JSON from navigation-mesh.json.
 * @param links - Navigation links from scene sectors, in scene order.
 */
export function readNavigation(file: unknown, links: readonly NavigationLink[]): NavigationRoutes {
  const polygons = polygonsOf(file)
  const edges = neighbours(polygons)
  const unattached: number[] = []
  function endpoint([x, y, z]: NavigationLink['from3D']) {
    return snap(polygons, { x, y, z })
  }
  for (const [index, link] of links.entries()) {
    const from = endpoint(link.from3D)
    const to = endpoint(link.to3D)
    if (!from || !to) unattached.push(index)
    else
      edges[from.index]!.push({
        index: to.index,
        linkIndex: index,
        link: { kind: link.type, cost: link.cost, from3D: from.position, to3D: to.position },
      })
  }
  return { polygons, edges, unattached }
}

export type NavigationProgress = { steps: readonly PathStep[]; index: number; tick: number }
export type LinkEvent = { name: 'link.started' | 'link.ended'; type: LinkType }

export function advancePath(
  actor: { position3D: Vector3D; navigation?: NavigationProgress },
  speed: number,
  emit: (event: LinkEvent) => void,
) {
  const route = actor.navigation
  const step = route?.steps[route.index]
  if (!route || !step) return false
  if (speed <= 0) return true
  const start = step.kind === 'walk' ? actor.position3D : step.from3D
  const end = step.to3D
  const share =
    step.kind === 'walk'
      ? speed / (ticksPerSecond * distance3D(start, end))
      : (route.tick + 1) / (ticksFromSeconds(step.cost / speed) || 1)
  if (step.kind !== 'walk' && !route.tick) emit({ name: 'link.started', type: step.kind })
  if (share >= 1) {
    actor.position3D = { ...end }
    route.index++
    route.tick = 0
    if (step.kind !== 'walk') emit({ name: 'link.ended', type: step.kind })
  } else {
    route.tick++
    actor.position3D = {
      x: lerp(start.x, end.x, share),
      y: lerp(start.y, end.y, share),
      z: lerp(start.z, end.z, share),
    }
  }
  return route.index < route.steps.length
}
