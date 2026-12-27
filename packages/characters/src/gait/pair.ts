import { clamp, type Vector3D } from '@automataframework/core'
import { advanceMotion, smoothMotion, restIntent, type MotionIntent } from './motion-intent.ts'

/** Tracks two actors handling a shared object. */
export type LivePair = {
  tick: number
  actors: MotionIntent[]
  grip3D: Vector3D
  object3D: Vector3D
}
/** Sets the width of the parcel held by the pair. */
export const parcelWidth = 0.18
// Turn the two base palms inward with fingers rising along the side faces.
const palms = Object.freeze([
  { x: 0.74, y: -0.555, z: -0.228, w: -0.304 },
  { x: 0.298, y: -0.236, z: 0.574, w: 0.726 },
])
/** Marks the tick when the actors make contact. */
export const contactTick = 120
/**
 * Initialises two actors around a shared grip.
 * @param centre - Centre of the interaction.
 */
export function livePair(centre: Vector3D): LivePair {
  const grip3D = { x: centre.x, y: centre.y + 1.18, z: centre.z + 0.18 }
  const pair = { tick: -1, grip3D, object3D: grip3D, actors: [restIntent(), restIntent()] }
  stepLivePair(pair)
  return pair
}
/**
 * Advances the paired actors and their shared parcel one tick.
 * @param pair - Interaction state to update.
 */
export function stepLivePair(pair: LivePair) {
  const tick = ++pair.tick
  const { x, y, z } = pair.grip3D
  const distance = tick < contactTick ? contactTick - tick : tick - contactTick
  const gap = 0.45 + clamp((distance - 48) / 72) * 0.76
  const reach = smoothMotion((tick - 80) / 30) * (1 - smoothMotion((tick - 128) / 40))
  for (const [index, actor] of pair.actors.entries()) {
    const sign = index === 0 ? 1 : -1
    const position = { x: x - sign * gap, y: y - 1.18, z: z - 0.18 }
    if (!tick) actor.position3D = position
    advanceMotion(actor, position)
    actor.facing3D = { x: sign, y: 0, z: 0.19 * reach }
    actor.lean = 0.035 * reach
    actor.shoulderDrop = 0.16 * reach
    actor.lookAt3D = { x: x + sign * gap, y: y + 0.32, z: position.z }
    actor.face.blinkSeed = index + 1
    const holds = index === Number(tick > contactTick)
    const offset = parcelWidth / 2 + 0.008
    const forward = 0.14 + reach * (gap - offset - 0.14)
    const target3D = { x: actor.position3D.x + sign * forward, y: y - (1 - reach) * (holds ? 0.14 : 0.32), z }
    const free = { grip: 0.19 }
    const passing = {
      grip: index ? smoothMotion((tick - 100) / 21) : 1 - smoothMotion((tick - 119) / 22),
      target3D,
      orientation3D: { ...palms[index]! },
    }
    actor.left = index ? passing : free
    actor.right = index ? free : passing
    if (holds) pair.object3D = distance === 0 ? { ...pair.grip3D } : { ...target3D, x: target3D.x + sign * offset }
  }
}
