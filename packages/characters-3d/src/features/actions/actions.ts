import { clamp, sine } from '@automataframework/core'
import { transform3D, type Matrix4 } from '@automataframework/3d/scene'
import { smoothMotion3D as smooth, type MotionIntent3D } from '../motion-intent/intent.ts'
export function action(intent: MotionIntent3D, root: Matrix4) {
  const cue = intent.action
  if (!cue) return intent
  const p = clamp(cue.progress, 0, 1),
    weight = smooth((p - 0.06) / 0.26) * (1 - smooth((p - 0.67) / 0.33))
  const result = { ...intent, left: { ...intent.left }, right: { ...intent.right } }
  const blend = (a: number, b: number) => a + (b - a) * weight
  function aim(side: 'left' | 'right', x: number, y: number, z: number, grip = 0) {
    const hand = result[side],
      sign = side === 'left' ? 1 : -1
    const end = hand.target3D ?? transform3D(root, { x: x * sign, y, z })
    hand.strength = weight
    hand.target3D = end
    hand.grip = blend(hand.grip, grip)
  }
  switch (cue.kind) {
    case 'wave':
      aim('right', 0.445 + 0.06 * sine(25 * p), 1.425 - 0.055 * sine(25 * p), 0.15, 0.055)
      result.right.spread = 0.47 * weight
      result.shift += 0.42 * weight
      break
    case 'reach': {
      const anticipation = smooth(p / 0.09) * (1 - smooth((p - 0.09) / 0.12))
      result.lean += 0.35 * weight - 0.09 * anticipation
      const grasp = intent.right.target3D ? smooth((p - 0.29) / 0.12) * (1 - smooth((p - 0.59) / 0.1)) : 0
      aim('right', 0.18, 1.22, 0.565, 0.08 + 0.72 * grasp)
      result.right.spread = 0.26 * weight * (1 - grasp)
      break
    }
    case 'point':
      aim('right', 0.16, 1.42, 0.46, 1)
      break
    case 'guard':
      for (const side of ['left', 'right'] as const) aim(side, 0.12, 1.48, 0.23, 1)
      break
    case 'balance':
      for (const side of ['left', 'right'] as const) aim(side, 0.61, 1.32, 0.04)
      break
    case 'recoil':
      result.react += weight
      result.lean -= 0.25 * weight
      break
    case 'fall':
    case 'recover': {
      const amount = cue.kind === 'fall' ? p : 1 - p
      result.crouch = amount * 1.65
      result.lean = amount * 0.98
      break
    }
  }
  return result
}
