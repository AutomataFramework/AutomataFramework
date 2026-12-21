import { arcCosine, cosine, sine, clamp } from '@automataframework/core'
import { smoothMotion3D, stride3D, type MotionFeet3D, type MotionIntent3D } from '../motion-intent/intent.ts'
import type { Frame3D } from './frame.ts'

export function cycle(frame: Frame3D, intent: MotionIntent3D, feet: MotionFeet3D) {
  const leg = frame.place('upperLegLeft').y - frame.place('footLeft').y
  const stride = stride3D(intent.speed, intent.legLength ?? leg)
  const jump = intent.jump
  const landing =
    jump && !jump.airborne
      ? (0.5 + 0.5 * smoothMotion3D(jump.ticks / 4)) * (1 - smoothMotion3D((jump.ticks - 4) / 18))
      : 0
  const air = jump?.airborne ? smoothMotion3D((jump.ticks + 1) / 6) : 0
  const tuck = air * (1 - 0.75 * smoothMotion3D(-(jump?.velocityY ?? 0) / 5))
  // Leave a standing plant at mid-stance so the first step cannot stretch a full stance behind the hips.
  if (!intent.speed || landing === 1) feet.restPhase = intent.phase
  const elapsed = feet.restPhase === null ? 1 : intent.phase - feet.restPhase
  const phase = feet.restPhase === null ? intent.phase : elapsed + 0.25
  const start = smoothMotion3D(elapsed / 0.18)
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
