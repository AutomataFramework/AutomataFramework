import { add3D, distance3D, scale3D, type Vector3D } from '@automataframework/core'
import { pull } from './funnel.ts'
import type { Edge, NavigationRoutes, PathFlags, PathStep } from './links.ts'
import { closest, snap } from './polygons.ts'

type Visit = {
  index: number
  position: Vector3D
  cost: number
  estimate: number
  via?: { edge: Edge; previous: Visit }
}

function advance(current: Visit, edge: Edge, goal: Vector3D, flags: PathFlags): Visit | undefined {
  let position: Vector3D
  let cost = current.cost
  if ('link' in edge) {
    if (edge.linkIndex !== undefined && flags.closedLinks?.includes(edge.linkIndex)) return
    const { kind, from3D, to3D } = edge.link
    if (flags.refuse?.includes(kind) || (flags.allow && !flags.allow.includes(kind))) return
    position = to3D
    cost += distance3D(current.position, from3D) + edge.link.cost
  } else {
    position = scale3D(add3D(edge.left, edge.right), 0.5)
    cost += distance3D(current.position, position)
  }
  return {
    index: edge.index,
    position,
    cost,
    estimate: cost + distance3D(position, goal),
    via: { edge, previous: current },
  }
}

function corridor(last: Visit) {
  const edges: Edge[] = []
  for (let visit = last; visit.via; visit = visit.via.previous) edges.push(visit.via.edge)
  return edges.toReversed()
}

/**
 * Find a path across a baked mesh. Disconnected goals return a partial path. Both endpoints need a nearby polygon.
 * @param routes - Mesh and links loaded once for the scene.
 * @param from3D - Starting world position.
 * @param to3D - Desired world position.
 * @param flags - Permitted or refused moves and closed links.
 */
export function findPath(
  routes: NavigationRoutes,
  from3D: Vector3D,
  to3D: Vector3D,
  flags: PathFlags = {},
): {
  readonly status: 'complete' | 'partial' | 'failed'
  readonly steps: readonly PathStep[]
} {
  const start = snap(routes.polygons, from3D)
  const goal = snap(routes.polygons, to3D)
  if (!start || !goal) return { status: 'failed', steps: [] }
  const first: Visit = {
    index: start.index,
    position: start.position,
    cost: 0,
    estimate: distance3D(start.position, goal.position),
  }
  const stepsTo = (last: Visit, destination: Vector3D) => {
    const steps = pull(start.position, corridor(last), destination)
    const initial = steps[0]
    const startsOnMesh = initial?.kind === 'walk' && distance3D(initial.to3D, start.position) === 0
    if (!startsOnMesh && distance3D(from3D, start.position) > 0) steps.unshift({ kind: 'walk', to3D: start.position })
    return steps
  }
  const open = [first]
  const costs = routes.polygons.map(() => Infinity)
  costs[first.index] = 0
  let nearest = first
  let end = closest(goal.position, routes.polygons[first.index]!)
  while (open.length) {
    open.sort((one, two) => two.estimate - one.estimate || two.index - one.index)
    const current = open.pop()!
    if (current.cost !== costs[current.index]) continue
    if (current.index === goal.index) return { status: 'complete', steps: stepsTo(current, goal.position) }
    const reached = closest(goal.position, routes.polygons[current.index]!)
    if (reached.distance < end.distance || (reached.distance === end.distance && current.index < nearest.index)) {
      nearest = current
      end = reached
    }
    for (const edge of routes.edges[current.index]!) {
      const next = advance(current, edge, goal.position, flags)
      if (!next || next.cost >= costs[next.index]!) continue
      costs[next.index] = next.cost
      open.push(next)
    }
  }
  return { status: 'partial', steps: stepsTo(nearest, end.position) }
}
