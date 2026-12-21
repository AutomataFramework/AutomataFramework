import { clamp, secondsFromTicks, type Vector3D } from '@automataframework/core'
import { restIntent3D, type MotionIntent3D } from '../motion-intent/intent.ts'

export type LivePair3D = {
  tick: number
  actors: MotionIntent3D[]
  grip3D: Vector3D
  object3D: Vector3D
}
export const parcelWidth3D = 0.18
// Turn the two base palms inward with fingers rising along the side faces.
const palms = [
  { x: 0.8, y: -0.6, z: 0, w: 0 },
  { x: 0, y: 0, z: 0.62, w: 0.78460181 },
]
export const contactTick3D = 120
export function livePair3D(centre: Vector3D): LivePair3D {
  const grip3D = { x: centre.x, y: centre.y + 1.32, z: centre.z + 0.18 }
  const pair = { tick: -1, grip3D, object3D: grip3D, actors: [restIntent3D(), restIntent3D()] }
  stepLivePair3D(pair)
  return pair
}
export function stepLivePair3D(pair: LivePair3D) {
  const tick = ++pair.tick
  const { x, y, z } = pair.grip3D
  const distance = tick < contactTick3D ? contactTick3D - tick : tick - contactTick3D
  const gap = 0.48 + clamp((distance - 48) / 72) * 0.76
  const reach = clamp(1 - distance / 40)
  for (const [index, actor] of pair.actors.entries()) {
    const sign = index === 0 ? 1 : -1
    actor.position3D = { x: x - sign * gap, y: y - 1.32, z: z - 0.18 }
    actor.facing3D = { x: sign, y: 0, z: 0 }
    actor.travel3D = { x: tick > contactTick3D ? -sign : sign, y: 0, z: 0 }
    actor.speed = distance > 48 && distance <= 120 ? 0.76 / secondsFromTicks(72) : 0
    actor.phase = secondsFromTicks(tick)
    const holds = index === Number(tick > contactTick3D)
    const offset = parcelWidth3D / 2 + 0.008
    const forward = 0.14 + reach * (gap - offset - 0.14)
    const target3D = { x: actor.position3D.x + sign * forward, y: y - (1 - reach) * (holds ? 0.14 : 0.32), z }
    const free = { grip: 0, target3D: { x: actor.position3D.x, y: y - 0.38, z: z - 0.48 } }
    const passing = { grip: holds ? 1 : reach, target3D, orientation3D: { ...palms[index]! } }
    actor.left = index ? passing : free
    actor.right = index ? free : passing
    if (holds) pair.object3D = distance === 0 ? { ...pair.grip3D } : { ...target3D, x: target3D.x + sign * offset }
  }
}
