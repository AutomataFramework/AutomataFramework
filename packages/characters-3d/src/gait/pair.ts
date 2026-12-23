import { clamp, type Vector3D } from '@automataframework/core'
import { advanceMotion3D, smoothMotion3D, restIntent3D, type MotionIntent3D } from './motion-intent.ts'

export type LivePair3D = {
  tick: number
  actors: MotionIntent3D[]
  grip3D: Vector3D
  object3D: Vector3D
}
export const parcelWidth3D = 0.18
// Turn the two base palms inward with fingers rising along the side faces.
const palms = Object.freeze([
  { x: 0.74, y: -0.555, z: -0.228, w: -0.304 },
  { x: 0.298, y: -0.236, z: 0.574, w: 0.726 },
])
export const contactTick3D = 120
export function livePair3D(centre: Vector3D): LivePair3D {
  const grip3D = { x: centre.x, y: centre.y + 1.18, z: centre.z + 0.18 }
  const pair = { tick: -1, grip3D, object3D: grip3D, actors: [restIntent3D(), restIntent3D()] }
  stepLivePair3D(pair)
  return pair
}
export function stepLivePair3D(pair: LivePair3D) {
  const tick = ++pair.tick
  const { x, y, z } = pair.grip3D
  const distance = tick < contactTick3D ? contactTick3D - tick : tick - contactTick3D
  const gap = 0.45 + clamp((distance - 48) / 72) * 0.76
  const reach = smoothMotion3D((tick - 80) / 30) * (1 - smoothMotion3D((tick - 128) / 40))
  for (const [index, actor] of pair.actors.entries()) {
    const sign = index === 0 ? 1 : -1
    const position = { x: x - sign * gap, y: y - 1.18, z: z - 0.18 }
    if (!tick) actor.position3D = position
    advanceMotion3D(actor, position)
    actor.facing3D = { x: sign, y: 0, z: 0.19 * reach }
    actor.lean = 0.035 * reach
    actor.shoulderDrop = 0.16 * reach
    actor.lookAt3D = { x: x + sign * gap, y: y + 0.32, z: position.z }
    actor.face.blinkSeed = index + 1
    const holds = index === Number(tick > contactTick3D)
    const offset = parcelWidth3D / 2 + 0.008
    const forward = 0.14 + reach * (gap - offset - 0.14)
    const target3D = { x: actor.position3D.x + sign * forward, y: y - (1 - reach) * (holds ? 0.14 : 0.32), z }
    const free = { grip: 0.19 }
    const passing = {
      grip: index ? smoothMotion3D((tick - 100) / 21) : 1 - smoothMotion3D((tick - 119) / 22),
      target3D,
      orientation3D: { ...palms[index]! },
    }
    actor.left = index ? passing : free
    actor.right = index ? free : passing
    if (holds) pair.object3D = distance === 0 ? { ...pair.grip3D } : { ...target3D, x: target3D.x + sign * offset }
  }
}
