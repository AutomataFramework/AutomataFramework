import { arcCosine, clamp, sine } from '@automataframework/core'
import { transform3D, type Matrix4 } from '@automataframework/3d/scene'
import type { MotionIntent3D } from '../motion-intent/intent.ts'
export function action(intent: MotionIntent3D, root: Matrix4) {
  const cue = intent.action
  if (!cue) return intent
  const p = clamp(cue.progress, 0, 1),
    weight = sine(p * arcCosine(-1))
  const result = { ...intent, left: { ...intent.left }, right: { ...intent.right } }
  const blend = (a: number, b: number) => a + (b - a) * weight
  function aim(side: 'left' | 'right', x: number, y: number, z: number, grip = 0) {
    const hand = result[side],
      sign = side === 'left' ? 1 : -1
    const end = hand.target3D ?? transform3D(root, { x: x * sign, y, z })
    const start = transform3D(root, { x: 0.33 * sign, y: 0.96, z: 0 })

    hand.target3D = { x: blend(start.x, end.x), y: blend(start.y, end.y), z: blend(start.z, end.z) }
    hand.grip = blend(hand.grip, grip)
  }
  switch (cue.kind) {
    case 'wave':
      aim('right', 0.32 + 0.15 * sine(19 * p), 1.74, 0.14)
      break
    case 'reach':
      aim('right', 0.18, 1.28, 0.42, 0.35)
      break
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
