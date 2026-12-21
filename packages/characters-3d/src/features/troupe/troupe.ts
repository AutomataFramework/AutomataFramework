import { normalize3D, subtract3D, type Vector3D, type World } from '@automataframework/core'
import { stepFigures3D } from '@automataframework/3d/scene'
import {
  advanceMotion3D,
  motion3D,
  restFeet3D,
  restIntent3D,
  type GroundQuery3D,
  type MotionAction3D,
  type MotionIntent3D,
} from '../motion-intent/intent.ts'
import { proceduralLayer3D } from '../motion-layer/layer.ts'
import { viseme3D, type SpeechCue3D } from '../speech/speech.ts'

export type ActorScript3D = {
  waypoints: readonly { tick: number; position3D: Vector3D; facing3D?: Vector3D }[]
  actions: readonly { tick: number; duration: number; kind: MotionAction3D }[]
  speech: readonly SpeechCue3D[]
}
export type Troupe3D = { tick: number; actors: MotionIntent3D[]; script: readonly ActorScript3D[] }
export function troupe3D(script: readonly ActorScript3D[]): Troupe3D {
  for (const { waypoints } of script) {
    if (
      waypoints[0]?.tick !== 0 ||
      waypoints.some(
        ({ tick }, index) => !Number.isSafeInteger(tick) || (index > 0 && tick <= waypoints[index - 1]!.tick),
      )
    )
      throw Error('Start at tick zero and give each waypoint a later whole tick.')
  }
  const troupe = { tick: -1, actors: script.map(restIntent3D), script }
  stepTroupe3D(troupe)
  return troupe
}
export function stepTroupe3D(troupe: Troupe3D) {
  const tick = ++troupe.tick
  for (const [index, actor] of troupe.actors.entries()) {
    const { waypoints, actions, speech } = troupe.script[index]!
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
    advanceMotion3D(actor, position)
    actor.facing3D = { ...(start.facing3D ?? actor.travel3D) }
    actor.face.blinkSeed = index + 1
    Object.assign(actor.face, viseme3D(speech, tick))
    const cue = actions.find((action) => tick >= action.tick && tick < action.tick + action.duration)
    if (cue) actor.action = { kind: cue.kind, progress: (tick - cue.tick) / cue.duration }
    else delete actor.action
  }
}

// Cast order is figure spawn order. A rewind starts a fresh set of foot plants.
export function poseCast3D(world: World, { actors, tick }: Pick<Troupe3D, 'actors' | 'tick'>, ground: GroundQuery3D) {
  let index = 0

  stepFigures3D(world, (entity, figure) => {
    const actor = actors[index++]
    if (!actor) return []
    const motion = entity.get(motion3D)!
    if (!tick) motion.feet = restFeet3D()
    motion.intent = actor
    return [proceduralLayer3D(entity, figure, ground)]
  })
}

export { paintedFace3D } from './expression.ts'
