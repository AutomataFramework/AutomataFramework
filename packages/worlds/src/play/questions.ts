import type { Vector3D, WorldQuery3D } from '@automataframework/core'
import type { Blockers } from '@automataframework/extensions/paths'
import type { PathMap3D } from '../agents/paths.ts'

/**
 * Provides spatial queries about sectors and routes.
 * @param query - World queries.
 * @param pathMap - Spatial route map.
 * @param blockers - Current closures.
 */
export function worldQuestions(query: WorldQuery3D, pathMap: PathMap3D, blockers: Blockers) {
  const sectors = pathMap.sectors ?? pathMap.places
  function sectorAt(position3D: Vector3D) {
    return query.areasAt(position3D).find((id) => sectors.has(id)) ?? null
  }
  function route(from3D: Vector3D, to3D: Vector3D) {
    const from = pathMap.places.get(sectorAt(from3D) ?? '')
    const to = pathMap.places.get(sectorAt(to3D) ?? '')
    if (from === undefined || to === undefined) return null
    const path = pathMap.route(blockers, from, to)
    return path?.places.map((place) => pathMap.positions3D[place]!) ?? null
  }
  return {
    ground: query.ground.bind(query),
    sweep: query.sweep.bind(query),
    sight: query.sight.bind(query),
    sectorAt,
    route,
  }
}
