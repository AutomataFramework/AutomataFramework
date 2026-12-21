import { clamp } from '@automataframework/core'
import type { MotionIntent3D } from '../motion-intent/intent.ts'
import type { Frame3D } from '../gait/frame.ts'
export function hands(frame: Frame3D, intent: MotionIntent3D) {
  for (const side of ['Left', 'Right']) {
    const left = side === 'Left',
      sign = left ? 1 : -1,
      hand = left ? intent.left : intent.right
    if (hand.target3D) frame.limb('Arm', 'hand', side, hand.target3D, { x: 0.4 * sign, y: -1, z: -0.5 })
    if (hand.orientation3D) frame.set('hand' + side, hand.orientation3D)
    if (!hand.grip) continue
    for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      if (!left && finger === 'index' && intent.action?.kind === 'point') continue
      for (const n of [1, 2, 3])
        frame.rotate(
          finger + '_0' + n + (left ? '_l' : '_r'),
          'z',
          -sign * clamp(hand.grip, 0, 1) * (finger === 'thumb' ? 0.28 : 0.55),
        )
    }
  }
}
