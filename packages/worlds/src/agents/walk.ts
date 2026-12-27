import { length3D, subtract3D, ticksPerSecond, type Vector3D } from '@automataframework/core'
import type { BrainRunner } from '@automataframework/extensions/brains'
import { requestRoute, type Blockers, type Walk } from '@automataframework/extensions/paths'
import { nextPlace, type PathMap3D } from './paths.ts'

type Walker = { map: PathMap3D; blockers: Blockers; walk: Walk; position3D: Vector3D; speed: number; step?: number }

/**
 * Registers a spatial walking action with a brain runner.
 * @param runner - Brain runner to extend.
 * @param read - Retrieves movement data for an actor.
 */
export function registerWalkAction3D<Subject>(runner: BrainRunner<Subject>, read: (subject: Subject) => Walker): void {
  runner.registerAction('walk-to-3d', (subject, params) => {
    const { map, blockers, walk, position3D, speed, step = 1 / ticksPerSecond } = read(subject)
    const place = params['place']
    const goal = typeof place === 'string' ? map.places.get(place) : undefined
    if (goal === undefined) return 'failed'
    const here = (point: Vector3D) => point.x === position3D.x && point.y === position3D.y && point.z === position3D.z
    const current = walk.goal < 0 ? map.positions3D.findIndex(here) : (walk.places[walk.index] ?? walk.index)
    if (current < 0) return 'failed'
    const atPlace = here(map.positions3D[current]!)
    if (atPlace) {
      if (goal === current) {
        walk.goal = -1
        return 'done'
      }
      if (goal !== walk.goal || walk.version !== blockers.version) requestRoute(map, blockers, walk, current, goal)
    } else if (walk.goal !== goal) {
      walk.goal = goal
      walk.version = -1
    }
    // Finish the edge before replanning at a junction.
    const next = walk.places[walk.index + 1]
    let target = next === undefined ? undefined : map.positions3D[next]
    // nextPlace uses flat reach. Keep a vertical edge until its height is reached too.
    if (!target || (atPlace && (target.x !== position3D.x || target.z !== position3D.z))) {
      const result = nextPlace(map, blockers, walk, position3D, 0)
      if (result.status !== 'walking') return result.status === 'arrived' ? 'done' : 'failed'
      target = result.position3D
    }
    const delta = subtract3D(target, position3D)
    const distance = length3D(delta)
    const stride = speed * step
    if (distance > stride) {
      position3D.x += delta.x * (stride / distance)
      position3D.y += delta.y * (stride / distance)
      position3D.z += delta.z * (stride / distance)
    } else {
      Object.assign(position3D, target)
      walk.index++
      if (walk.places[walk.index] === goal) {
        walk.goal = -1
        return 'done'
      }
    }
    return 'running'
  })
}
