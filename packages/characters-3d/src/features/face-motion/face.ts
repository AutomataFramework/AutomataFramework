import { angleOf, clamp, subtract3D } from '@automataframework/core'
import type { MotionIntent3D, MotionFeet3D } from '../motion-intent/intent.ts'
import type { Frame3D } from '../gait/frame.ts'
export function face(frame: Frame3D, intent: MotionIntent3D, state: MotionFeet3D) {
  const { lookAt3D, face: expression } = intent
  let { x, y } = expression.gaze
  if (lookAt3D) {
    const delta = subtract3D(lookAt3D, frame.place('head'))
    const m = frame.root
    x += angleOf(delta.x * m[0]! + delta.z * m[2]!, delta.x * m[8]! + delta.z * m[10]!)
    y += angleOf(delta.y, Math.sqrt(delta.x ** 2 + delta.z ** 2))
  }
  const closing = state.tick % 213
  state.face = {
    gaze: { x, y },
    blink: clamp(expression.blink + (closing < 8 ? (closing * (8 - closing)) / 16 : 0), 0, 1),
    brows: clamp(expression.brows + intent.react * 0.5, -1, 1),
    mouth: clamp(expression.mouth, 0, 1),
  }
  for (const joint of ['neck', 'head']) {
    frame.rotate(joint, 'y', clamp(x, -1.25, 1.25) * 0.5)
    frame.rotate(joint, 'x', -clamp(y, -0.7, 0.7) * 0.5)
  }
}
