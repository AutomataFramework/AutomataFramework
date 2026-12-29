import {
  type SecondOrderAngleState,
  angleOf,
  sine,
  cosine,
  secondOrderAngleState,
  stepSecondOrderAngle,
  secondsFromTicks,
  type Vector2D,
  type Vector3D,
  clamp,
  distance2D,
  length3D,
  lerp,
  normalize3D,
  subtract3D,
  ticksPerSecond,
} from '@automataframework/core'
import { type Blockers, type Walk, createWalk, requestRoute } from '@automataframework/extensions/paths'
import type { Walker } from '@automataframework/extensions/sequences'
import type { PathMap3D } from './paths.ts'

/** Tracks a walker's spatial position, facing and route. */
export type Walker3D = {
  position3D: Vector3D
  facing3D: Vector3D
  turn?: SecondOrderAngleState
  walk: Walk
  flat2D: Vector2D
  from2D: Vector2D | null
}

export const walkerTurn = { frequency: 3, dampingRatio: 0.85, initialResponse: 0 }

function turnAlongEdge(actor: Walker3D, x: number, z: number) {
  if (!x && !z) return
  const turn = actor.turn ?? secondOrderAngleState(angleOf(actor.facing3D.x, actor.facing3D.z))
  actor.turn = stepSecondOrderAngle(turn, angleOf(x, z), walkerTurn, secondsFromTicks(1))
  actor.facing3D = { x: sine(actor.turn.value), y: 0, z: cosine(actor.turn.value) }
}

function facing(x: number, z: number, fallback: Vector3D) {
  return x || z ? normalize3D({ x, y: 0, z }) : fallback
}

/**
 * Creates a walker at a named place.
 * @param map - Spatial route map.
 * @param place - Starting place name.
 * @param facing3D - Initial facing direction.
 */
export function createWalker(map: PathMap3D, place: string, facing3D?: Vector3D): Walker3D {
  const index = map.places.get(place)
  if (index === undefined) throw new Error(`There is no place named "${place}".`)
  return {
    position3D: { ...map.positions3D[index]! },
    facing3D: facing(facing3D?.x ?? 0, facing3D?.z ?? 0, { x: 0, y: 0, z: 1 }),
    walk: createWalk(),
    flat2D: { ...map.positions2D[index]! },
    from2D: null,
  }
}

function at(position2D: Vector2D, place: Vector2D) {
  return position2D.x === place.x && position2D.y === place.y
}

function edgeOf(map: PathMap3D, walk: Walk) {
  const from = walk.places[walk.index]
  const to = walk.places[walk.index + 1]
  if (from === undefined || to === undefined) return
  const start2D = map.positions2D[from]!
  return {
    start2D,
    length: distance2D(start2D, map.positions2D[to]!),
    start3D: map.positions3D[from]!,
    end3D: map.positions3D[to]!,
  }
}

/**
 * Supply the sequencer's walker for a speed in metres per second.
 * @param actor - Actor to move.
 * @param map - Spatial route map.
 * @param blockers - Current closures.
 * @param speed - Movement per step.
 */
export function walkerFor(actor: Walker3D, map: PathMap3D, blockers: Blockers, speed: number): Walker {
  if (actor.walk.goal < 0) {
    // A skip can finish several moves before the next tick.
    if (actor.from2D) settleWalker(actor, map)
    actor.from2D = { ...actor.flat2D }
  }
  const { flat2D, walk } = actor
  const current = walk.places[walk.index] ?? walk.index
  // A changed route can have a different scale on its first edge.
  if (walk.goal >= 0 && walk.version !== blockers.version && at(flat2D, map.positions2D[current]!))
    requestRoute(map, blockers, walk, current, walk.goal)
  const edge = edgeOf(map, walk)
  let step = 0
  if (edge) {
    const metres = length3D(subtract3D(edge.end3D, edge.start3D))
    step = metres ? (speed * edge.length) / (metres * ticksPerSecond) : edge.length
  }
  return { map, blockers, walk, position2D: flat2D, speed: step }
}

/**
 * Lift the graph position into the world after each sequencer tick or skip.
 * @param actor - Actor whose movement to resolve.
 * @param map - Spatial route map.
 */
export function settleWalker(actor: Walker3D, map: PathMap3D): void {
  const { flat2D, from2D, walk } = actor
  if (!from2D) return
  if (walk.goal < 0) {
    const start = map.positions3D[map.positions2D.findIndex((place) => at(from2D, place))]!
    const end = map.positions3D[map.positions2D.findIndex((place) => at(flat2D, place))]!
    actor.position3D = { ...end }
    actor.facing3D = facing(end.x - start.x, end.z - start.z, actor.facing3D)
    // A skip has no intermediate edges. Both paths finish with the same heading and no angular velocity.
    delete actor.turn
    actor.walk = createWalk()
    actor.from2D = null
    return
  }
  const edge = edgeOf(map, walk)
  if (!edge) {
    // A route blocked at a bend stores the reached place in index.
    actor.position3D = { ...map.positions3D[walk.index]! }
    return
  }
  const { start2D, start3D, end3D, length } = edge
  const share = length ? clamp(distance2D(start2D, flat2D) / length) : 0
  actor.position3D = {
    x: lerp(start3D.x, end3D.x, share),
    y: lerp(start3D.y, end3D.y, share),
    z: lerp(start3D.z, end3D.z, share),
  }
  turnAlongEdge(actor, end3D.x - start3D.x, end3D.z - start3D.z)
}
