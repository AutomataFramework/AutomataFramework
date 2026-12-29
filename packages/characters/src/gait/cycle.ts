import {
  arcCosine,
  cosine,
  sine,
  clamp,
  secondsFromTicks,
  secondOrderState,
  stepSecondOrder,
} from '@automataframework/core'
import { smoothMotion, stride as sceneStride, type MotionFeet, type MotionIntent } from './motion-intent.ts'
import { gaitIntent, type MotionState } from './responses.ts'
import type { Frame3D } from './frame.ts'

export function posture(intent: MotionIntent, feet: MotionState, reset: boolean) {
  const follow = (key: keyof NonNullable<MotionState['posture']>) => {
    const previous = reset ? undefined : feet.posture?.[key]
    return previous
      ? stepSecondOrder(previous, intent[key], gaitIntent, secondsFromTicks(1))
      : secondOrderState(intent[key])
  }
  feet.posture = { lean: follow('lean'), crouch: follow('crouch'), shift: follow('shift'), react: follow('react') }
  return feet.posture
}

export function cycle(frame: Frame3D, intent: MotionIntent, feet: MotionFeet) {
  const leg = frame.place('upperLegLeft').y - frame.place('footLeft').y
  const stride = sceneStride(intent.speed, intent.legLength ?? leg)
  const jump = intent.jump
  const landing =
    jump && !jump.airborne ? (0.5 + 0.5 * smoothMotion(jump.ticks / 4)) * (1 - smoothMotion((jump.ticks - 4) / 18)) : 0
  const air = jump?.airborne ? smoothMotion((jump.ticks + 1) / 6) : 0
  const tuck = air * (1 - 0.75 * smoothMotion(-(jump?.velocityY ?? 0) / 5))
  // Leave a standing plant at mid-stance so the first step cannot stretch a full stance behind the hips.
  if (!intent.speed || landing === 1) feet.restPhase = intent.phase
  const elapsed = feet.restPhase === null ? 1 : intent.phase - feet.restPhase
  const phase = feet.restPhase === null ? intent.phase : elapsed + 0.25
  const start = smoothMotion(elapsed / 0.18)
  const weight = stride.weight * (1 - landing) * (1 - air) * start
  const angle = 2 * arcCosine(-1) * phase
  return {
    phase,
    start,
    leg,
    height: leg * 2.1,
    weight,
    air,
    landing,
    tuck,
    run: stride.run,
    length: clamp(stride.length, 0, leg * 1.9) * (1 - landing),
    swing: cosine(angle + stride.run * 0.6),
    support: sine(angle),
  }
}
export type Cycle = ReturnType<typeof cycle>
