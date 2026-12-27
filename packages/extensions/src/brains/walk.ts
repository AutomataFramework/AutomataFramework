import type { Vector2D } from '@automataframework/core'
import type { Blockers, PathMap } from '../paths/map.ts'
import { atPlace2D, currentPlace, followRoute2D, requestRoute, type Walk } from '../paths/walk.ts'
import type { BrainRunner } from './brains.ts'

type Walker = { map: PathMap; blockers: Blockers; walk: Walk; position2D: Vector2D; speed: number }

/**
 * Registers walking to a destination as a brain action.
 * @param runner - Brain runner to extend.
 * @param read - Gets movement state for a subject.
 */
export function registerWalkAction<Subject>(runner: BrainRunner<Subject>, read: (subject: Subject) => Walker): void {
  runner.registerAction('walk-to', (subject, params) => {
    const { map, blockers, walk, position2D, speed } = read(subject)
    const place = params['place']
    const goal = typeof place === 'string' ? map.places.get(place) : undefined
    if (goal === undefined) return 'failed'
    if (walk.goal !== goal) {
      const from =
        walk.goal < 0 ? map.positions2D.findIndex((point) => atPlace2D(position2D, point)) : currentPlace(walk)
      if (from < 0) return 'failed'
      if (atPlace2D(position2D, map.positions2D[from]!)) {
        if (from === goal) {
          walk.goal = -1
          return 'done'
        }
        requestRoute(map, blockers, walk, from, goal)
      } else {
        if (walk.goal < 0 || !walk.places.length) return 'failed'
        // Finish the current step before switching wants.
        walk.goal = goal
        walk.version = -1
      }
    }
    const status = followRoute2D(map, blockers, walk, position2D, speed)
    if (status === 'arrived') return 'done'
    return status === 'walking' ? 'running' : 'failed'
  })
}
