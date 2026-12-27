import type { Vector3D } from '@automataframework/core'
import {
  type Blockers,
  type PathMap,
  type PathsFile,
  type Walk,
  createPathMap,
  requestRoute,
} from '@automataframework/extensions/paths'

/** Pairs a routing map with positions in three dimensions. */
export type PathMap3D = PathMap & { sectors?: ReadonlySet<string>; positions3D: readonly Vector3D[] }

/**
 * Associates each path location with a world position.
 * @param paths - Path network.
 * @param positions3D - World positions in path order.
 */
export function createPathMap3D(paths: PathsFile, positions3D: readonly Vector3D[]): PathMap3D {
  const map = createPathMap(paths)
  if (map.positions2D.length !== positions3D.length) throw new Error('Give every path place a 3D position.')
  const sectors = new Set(map.places.keys())
  // Compiled worlds append portal places after sectors, with two edges per portal.
  const graph = paths.graph
  if (graph && graph.edges.length % 2 === 0) {
    const firstPortal = graph.places.length - graph.edges.length / 2
    for (let index = 0; index < graph.edges.length; index += 2) {
      const id = graph.places[firstPortal + index / 2]?.id
      if (id && graph.edges[index]!.to === id && graph.edges[index + 1]!.from === id) sectors.delete(id)
    }
  }
  return { ...map, positions3D, sectors }
}

/** Reports walking status and the next destination when moving. */
export type NextPlace =
  { status: 'idle' | 'blocked' | 'arrived' } | { status: 'walking'; place: number; position3D: Vector3D }

/**
 * Finds the next route point after accounting for arrival and closures.
 * @param map - Spatial route map.
 * @param blockers - Current closures.
 * @param walk - Route progress.
 * @param position3D - Walker position.
 * @param reach - Arrival distance.
 */
export function nextPlace(
  map: PathMap3D,
  blockers: Blockers,
  walk: Walk,
  position3D: Vector3D,
  reach: number,
): NextPlace {
  if (walk.goal < 0) return { status: 'idle' }
  if (walk.version !== blockers.version) {
    const current = walk.places[walk.index] ?? walk.index
    requestRoute(map, blockers, walk, current, walk.goal)
  }
  if (!walk.places.length) return { status: 'blocked' }
  while (walk.index + 1 < walk.places.length) {
    const place = walk.places[walk.index + 1]!
    const target = map.positions3D[place]!
    const x = target.x - position3D.x
    const z = target.z - position3D.z
    if (x * x + z * z > reach * reach) return { status: 'walking', place, position3D: target }
    walk.index++
  }
  walk.goal = -1
  return { status: 'arrived' }
}
