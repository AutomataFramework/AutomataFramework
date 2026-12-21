import { clamp, cross3D, normalize3D, subtract3D } from '@automataframework/core'
import type { Finger3D, MotionIntent3D } from '../motion-intent/intent.ts'
import type { Frame3D } from '../gait/frame.ts'
const fan: Record<Finger3D, number> = { index: 0.26, middle: 0.08, ring: -0.08, pinky: -0.26, thumb: 0.38 }
const fingers = Object.keys(fan) as Finger3D[]

function palmNormal(frame: Frame3D, side: string, suffix: string) {
  const wrist = frame.place('hand' + side)
  const ray = (finger: Finger3D) => subtract3D(frame.place(finger + '_01' + suffix), wrist)
  return normalize3D(cross3D(ray('pinky'), ray('index')))
}

export function hands(frame: Frame3D, intent: MotionIntent3D) {
  for (const side of ['Left', 'Right']) {
    const left = side === 'Left',
      sign = left ? 1 : -1,
      hand = left ? intent.left : intent.right
    if (hand.target3D) frame.limb('Arm', 'hand', side, hand.target3D, { x: 0.4 * sign, y: -1, z: -0.5 })
    if (hand.orientation3D) frame.set('hand' + side, hand.orientation3D)
    if (!hand.grip && !hand.fingers && !hand.spread) continue
    const suffix = left ? '_l' : '_r'
    const spread = clamp(hand.spread ?? 0, -1, 1)
    const normal = spread && palmNormal(frame, side, suffix)
    for (const finger of fingers) {
      if (!left && finger === 'index' && intent.action?.kind === 'point') continue
      if (normal) frame.rotateAround(finger + '_01' + suffix, normal, spread * fan[finger])
      const curl = clamp(hand.fingers?.[finger] ?? hand.grip)
      if (!curl) continue
      const angle = -sign * curl * (finger === 'thumb' ? 0.28 : 0.55)
      for (const joint of [1, 2, 3]) frame.rotate(finger + '_0' + joint + suffix, 'z', angle)
    }
  }
}
