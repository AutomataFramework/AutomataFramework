import { hostOf, simulationOf, normalize3D, subtract3D, type Vector3D, type World } from '@automataframework/core'
import { stepFigures } from '@automataframework/3d/scene'
import {
  advanceMotion,
  motion as motionComponent,
  restFeet,
  restIntent,
  type GroundQuery,
  type MotionAction,
  type MotionIntent,
} from '../gait/motion-intent.ts'
import { proceduralLayer } from './layer.ts'
import { viseme, type SpeechCue } from './speech.ts'

/** Describes an actor's timed waypoints and actions. */
export type ActorScript = {
  waypoints: readonly { tick: number; position3D: Vector3D; facing3D?: Vector3D }[]
  actions: readonly { tick: number; duration: number; kind: MotionAction }[]
  speech: readonly SpeechCue[]
}
/** Tracks a cast of scripted actors on a shared timeline. */
export type Troupe = { tick: number; actors: MotionIntent[]; script: readonly ActorScript[] }
/**
 * Creates a cast after validating actor waypoints.
 * @param script - Scripts for the actors.
 */
export function troupe(script: readonly ActorScript[]): Troupe {
  for (const { waypoints } of script) {
    if (
      waypoints[0]?.tick !== 0 ||
      waypoints.some(
        ({ tick }, index) => !Number.isSafeInteger(tick) || (index > 0 && tick <= waypoints[index - 1]!.tick),
      )
    )
      throw Error('Start at tick zero and give each waypoint a later whole tick.')
  }
  const cast = { tick: -1, actors: script.map(restIntent), script }
  stepTroupe(cast)
  return cast
}
/**
 * Advances a scripted cast by one tick.
 * @param cast - Troupe to update.
 */
export function stepTroupe(cast: Troupe) {
  const tick = ++cast.tick
  for (const [index, actor] of cast.actors.entries()) {
    const { waypoints, actions, speech } = cast.script[index]!
    const next = waypoints.findIndex((point) => point.tick > tick)
    const start = waypoints[next < 0 ? waypoints.length - 1 : next - 1]!
    const end = waypoints[next]
    const position = { ...start.position3D }
    if (end) {
      const delta = subtract3D(end.position3D, start.position3D)
      if (!tick && (delta.x || delta.z)) actor.travel3D = normalize3D({ x: delta.x, y: 0, z: delta.z })
      const duration = end.tick - start.tick
      const progress = (tick - start.tick) / duration
      for (const axis of ['x', 'y', 'z'] as const) position[axis] += delta[axis] * progress
    }
    if (!tick) actor.position3D = position
    advanceMotion(actor, position)
    actor.facing3D = { ...(start.facing3D ?? actor.travel3D) }
    actor.face.blinkSeed = index + 1
    Object.assign(actor.face, viseme(speech, tick))
    const cue = actions.find((action) => tick >= action.tick && tick < action.tick + action.duration)
    if (cue) actor.action = { kind: cue.kind, progress: (tick - cue.tick) / cue.duration }
    else delete actor.action
  }
}

// Cast order is figure spawn order. A rewind starts a fresh set of foot plants.
/**
 * Poses the cast's figures against the ground.
 * @param world - World containing actor entities.
 * @param ground - Surface sampler for foot placement.
 */
export function poseCast(world: World, { actors, tick }: Pick<Troupe, 'actors' | 'tick'>, ground: GroundQuery) {
  const simulation = simulationOf(hostOf(world))
  let index = 0

  stepFigures(world, (entity, figure) => {
    const actor = actors[index++]
    if (!actor) return []
    const motion = entity.get(motionComponent)!
    if (!tick) motion.feet = restFeet()
    motion.intent = actor
    return [proceduralLayer(entity, figure, ground, simulation)]
  })
}

export { paintedFace } from './expression.ts'
