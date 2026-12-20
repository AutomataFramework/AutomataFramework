import { type Vector2D, moveToward2D } from '@automataframework/core'
import type { Blockers, PathMap } from './map.ts'

export type Walk = { goal: number; places: number[]; index: number; version: number }
export const createWalk = (): Walk => ({ goal: -1, places: [], index: 0, version: 0 })

export function requestRoute(map: PathMap, blockers: Blockers, walk: Walk, from: number, goal: number): boolean {
  const route = map.route(blockers, from, goal)
  walk.goal = goal
  walk.places = route?.places ?? []
  // With no route, keep the place to start from when a way opens.
  walk.index = route ? 0 : from
  walk.version = blockers.version
  return route !== null
}

export function currentPlace(walk: Walk): number {
  return walk.places[walk.index] ?? walk.index
}

export function atPlace2D(position2D: Vector2D, place: Vector2D): boolean {
  return position2D.x === place.x && position2D.y === place.y
}

export function followRoute2D(
  map: PathMap,
  blockers: Blockers,
  walk: Walk,
  position2D: Vector2D,
  speed: number,
): 'idle' | 'walking' | 'arrived' | 'blocked' {
  if (walk.goal < 0) return 'idle'
  const current = currentPlace(walk)
  if (walk.version !== blockers.version && atPlace2D(position2D, map.positions2D[current]!))
    requestRoute(map, blockers, walk, current, walk.goal)
  if (!walk.places.length) return 'blocked'
  const next = walk.places[walk.index + 1]
  if (next !== undefined) {
    const target = map.positions2D[next]!
    moveToward2D(position2D, target, speed, position2D)
    if (!atPlace2D(position2D, target)) return 'walking'
    walk.index++
    if (next !== walk.goal) {
      if (walk.version !== blockers.version && !requestRoute(map, blockers, walk, next, walk.goal)) return 'blocked'
      return 'walking'
    }
  }
  walk.goal = -1
  return 'arrived'
}
