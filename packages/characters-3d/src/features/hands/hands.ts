import { clamp, sine, cross3D, normalize3D, subtract3D } from '@automataframework/core'
import type { Finger3D, MotionIntent3D } from '../motion-intent/intent.ts'
import type { Frame3D } from '../gait/frame.ts'
const fan: Record<Finger3D, number> = { index: 0.26, middle: 0.08, ring: -0.08, pinky: -0.26, thumb: 0.38 }
const delay = { pinky: 0, ring: 0.06, middle: 0.12, index: 0.18, thumb: 0.23 }
const fingers = Object.keys(fan) as Finger3D[]

function palmNormal(frame: Frame3D, side: string, suffix: string) {
  const wrist = frame.place('hand' + side)
  const ray = (finger: Finger3D) => subtract3D(frame.place(finger + '_01' + suffix), wrist)
  return normalize3D(cross3D(ray('pinky'), ray('index')))
}

export function hands(frame: Frame3D, intent: MotionIntent3D, run: number) {
  for (const side of ['Left', 'Right']) {
    const left = side === 'Left',
      sign = left ? 1 : -1,
      hand = left ? intent.left : intent.right
    if (hand.target3D) {
      const strength = hand.strength ?? 1
      const wave = !left && intent.action?.kind === 'wave'
      const blend = frame.blendFromPose(['upperArm' + side, 'lowerArm' + side, 'hand' + side], strength * 10)
      const start = frame.place('hand' + side)
      const delta = subtract3D(hand.target3D, start)
      const target = {
        x: start.x + delta.x * strength,
        y: start.y + delta.y * strength,
        z: start.z + delta.z * strength,
      }
      const pole = {
        x: sign * (0.5 + (wave ? 0.36 * strength : 0)),
        y: -0.24 - 0.76 * strength,
        z: -1 + 0.56 * strength,
      }
      const reaching = !left && intent.action?.kind === 'reach'
      // Roll the upper arm into the reach while the clavicle stays level.
      if (reaching) frame.rotate('upperArmRight', 'y', 0.76 * strength)
      frame.limb('Arm', 'hand', side, target, pole)
      if (reaching) {
        const settle = frame.blendFromPose(['handRight'], strength)
        frame.reset('handRight')
        frame.rotate('handRight', 'z', 0.29)
        frame.rotate('handRight', 'x', -1.34)
        settle?.()
      }
      if (wave) {
        const beat = sine(25 * intent.action!.progress - 0.45)
        frame.rotate('head', 'z', -0.1 * strength)
        frame.reset('handRight')
        frame.rotate('handRight', 'z', -2.84 * strength)
        frame.rotate('handRight', 'y', 1.57 * strength)
        frame.rotate('handRight', 'z', (0.55 + 0.32 * beat) * strength)
      }
      blend?.()
    }
    if (hand.orientation3D) frame.set('hand' + side, hand.orientation3D)
    if (!hand.grip && !hand.fingers && !hand.spread && (hand.target3D || !run)) continue
    const suffix = left ? '_l' : '_r'
    const spread = clamp(hand.spread ?? 0, -1, 1)
    const normal = spread && palmNormal(frame, side, suffix)
    for (const finger of fingers) {
      if (!left && finger === 'index' && intent.action?.kind === 'point') continue
      if (normal) frame.rotateAround(finger + '_01' + suffix, normal, spread * fan[finger])
      const lag = delay[finger]
      const grip = hand.target3D ? hand.grip : hand.grip + run * (1 - hand.grip)
      const curl = clamp(hand.fingers?.[finger] ?? (grip - lag) / (1 - lag))
      if (!curl) continue
      const angle = curl * (finger === 'thumb' ? 0.28 : 0.82)
      for (const joint of [1, 2, 3]) frame.flex(finger + '_0' + joint + suffix, angle)
    }
  }
}
