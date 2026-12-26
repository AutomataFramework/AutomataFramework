import { gameTick } from '@automataframework/core'
import { angleOf, clamp, subtract3D } from '@automataframework/core'
import { smoothMotion3D, type MotionIntent3D, type MotionFeet3D } from '../gait/motion-intent.ts'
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
  const seed = expression.blinkSeed ?? 0
  const closing = (gameTick(state) + seed * 85) % (213 + ((seed * 17) % 45))
  const blink = closing < 4 ? smoothMotion3D(closing / 4) : 1 - smoothMotion3D((closing - 4) / 7)
  const lid = (value: number) => clamp(clamp(value) + blink)
  const brow = (value: number) => clamp(value + intent.react * 0.5, -1, 1)
  const lead = clamp(expression.eyeLead ?? 0)
  const yaw = clamp(x, -1.25, 1.25)
  const pitch = clamp(y, -0.7, 0.7)
  const eyeGaze = { x: yaw * lead, y: pitch * lead }
  const { lids, browLift } = expression
  state.face = {
    gaze: { x, y },
    eyeGaze,
    blink: clamp(expression.blink + blink, 0, 1),
    lids: { left: lid(lids?.left ?? expression.blink), right: lid(lids?.right ?? expression.blink) },
    browLift: { left: brow(browLift?.left ?? expression.brows), right: brow(browLift?.right ?? expression.brows) },
    brows: brow(expression.brows),
    jawDrop: clamp(expression.jawDrop ?? expression.mouth),
    round: clamp(expression.round ?? 0),
    mouth: clamp(expression.mouth, 0, 1),
  }
  for (const joint of ['neck', 'head']) {
    frame.rotate(joint, 'y', yaw * (1 - lead) * 0.5)
    frame.rotate(joint, 'x', -pitch * (1 - lead) * 0.5)
  }
  for (const side of ['left', 'right'] as const) {
    const eye = 'eye_' + side[0]
    const upper = 'lid_upper_' + side[0]
    const arch = 'brow_' + side[0]
    if (frame.has(eye)) {
      frame.rotate(eye, 'y', eyeGaze.x)
      frame.rotate(eye, 'x', -eyeGaze.y)
    }
    if (frame.has(upper)) frame.rotate(upper, 'x', state.face.lids[side] * 0.7)
    if (frame.has(arch)) frame.rotate(arch, 'z', state.face.browLift[side] * (side === 'left' ? 0.25 : -0.25))
  }
}
