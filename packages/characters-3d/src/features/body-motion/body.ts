import { arcCosine, sine, clamp } from '@automataframework/core'
import type { MotionIntent3D } from '../motion-intent/intent.ts'
import type { Frame3D } from '../gait/frame.ts'
export function body(frame: Frame3D, intent: MotionIntent3D, tick: number) {
  const sway = intent.shift + 0.18 * intent.idle * sine(tick / 42)
  const breath = 0.025 * intent.breath * sine(tick / 33)
  frame.move(0, 0.065 * sway)
  frame.move(1, -0.035 - 0.35 * intent.crouch + 0.22 * breath)
  frame.rotate('spineLower', 'x', intent.lean + 0.28 * intent.crouch - 0.3 * intent.react)
  frame.rotate('spineUpper', 'z', -0.1 * sway)
  frame.rotate('neck', 'x', 0.16 * intent.react - breath)
  const swing = sine((intent.phase - 0.3) * (2 * arcCosine(-1))) * clamp(intent.speed * 0.25, 0, 0.8)
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1
    frame.rotate('shoulder' + side, 'z', sign * (breath + 0.12 * intent.react))
    frame.rotate('upperArm' + side, 'x', -sign * swing)
  }
}
