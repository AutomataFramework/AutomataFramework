import { clamp, sine, secondsFromTicks } from '@automataframework/core'
import type { MotionIntent } from './motion-intent.ts'
import type { Frame3D } from './frame.ts'
import { posture, type Cycle } from './cycle.ts'
import type { MotionState } from './responses.ts'

// Apply authored action envelopes after following the actor's posture.
export function bodyIntent(intent: MotionIntent, feet: MotionState, reset: boolean): MotionIntent {
  const { lean, crouch, shift, react } = posture(intent, feet, reset)
  return { ...intent, lean: lean.value, crouch: crouch.value, shift: shift.value, react: react.value }
}

export function body(frame: Frame3D, intent: MotionIntent, tick: number, cycle: Cycle) {
  const { height, run, swing, support, weight, air, landing, tuck } = cycle
  const time = secondsFromTicks(tick)
  const breath = intent.breath * sine(2.17 * time)
  const shift = 0.004 * intent.idle * sine(1.54 * time) + 0.016 * weight * support
  const twist = -0.115 * weight * swing
  const roll = 0.027 * weight * support
  const bob = (0.006 + 0.01 * run) * weight * (2 * swing * swing - 1)
  const reach = intent.action?.kind === 'reach' ? (intent.right.strength ?? 0) : 0
  const lean =
    intent.lean +
    0.28 * intent.crouch -
    0.3 * intent.react +
    weight * (0.044 + 0.17 * run) +
    0.34 * air +
    0.52 * landing
  frame.move(0, 0.065 * intent.shift + height * shift)
  frame.move(1, -height * (0.014 + bob + 0.19 * landing) - 0.35 * intent.crouch)
  frame.move(2, height * (0.028 * reach - 0.085 * landing))
  frame.rotate('hips', 'y', twist)
  frame.rotate('hips', 'z', roll)
  for (const joint of ['spineLower', 'spineMiddle', 'spineUpper', 'spine_04', 'spine_05']) {
    if (frame.has(joint)) frame.rotate(joint, 'y', -0.42 * twist)
  }
  frame.rotate('spineLower', 'x', lean - 0.012 * breath)
  frame.rotate('spineUpper', 'z', -roll - 0.1 * intent.shift)
  frame.rotate('neck', 'x', 0.16 * intent.react - 0.01 * breath - 0.72 * lean)
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1
    const drive = sign * swing * weight
    const balance = 1.33 * air + 1.24 * landing + 0.48 * tuck
    const back = side === 'Left' ? 0.36 * reach : 0
    const pump = run * weight
    const elbow = 0.27 + 1.13 * pump + (0.12 + 0.01 * run) * clamp(-drive) + 0.31 * air + 0.5 * back
    frame.rotate('shoulder' + side, 'z', sign * (0.012 * breath + 0.12 * intent.react - (intent.shoulderDrop ?? 0)))
    frame.rotate('upperArm' + side, 'z', -sign * (0.105 - 0.2 * back))
    frame.rotate('upperArm' + side, 'x', 0.115 + drive * (0.47 + 0.39 * run) + 0.16 * pump + back - balance)
    frame.rotate('lowerArm' + side, 'x', -elbow)
  }
}
