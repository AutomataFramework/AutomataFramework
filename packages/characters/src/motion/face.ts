import {
  gameTick,
  angleOf,
  clamp,
  secondOrderState,
  type SecondOrderState,
  secondsFromTicks,
  stepSecondOrder,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { followGaze } from '../face/gaze.ts'
import { smoothMotion, type MotionIntent } from '../gait/motion-intent.ts'
import type { Frame3D } from '../gait/frame.ts'
import { expression as expressionSettings, type ExpressionChannel, type MotionState } from '../gait/responses.ts'

// Return exact authored controls at rest without rounding the saved response.
function control({ value, previousTarget }: SecondOrderState) {
  const error = previousTarget - value
  return error * error < 1e-12 ? previousTarget : value
}

export function face(frame: Frame3D, intent: MotionIntent, state: MotionState, reset: boolean, target?: Vector3D) {
  const { lookAt3D, face: expression } = intent
  let { x, y } = expression.gaze
  if (lookAt3D) {
    const delta = subtract3D(lookAt3D, frame.place('head'))
    const m = frame.root
    x += angleOf(delta.x * m[0]! + delta.z * m[2]!, delta.x * m[8]! + delta.z * m[10]!)
    y += angleOf(delta.y, Math.sqrt(delta.x * delta.x + delta.z * delta.z))
  }
  const seed = expression.blinkSeed ?? 0
  const closing = (gameTick(state) + seed * 85) % (213 + ((seed * 17) % 45))
  const blink = closing < 4 ? smoothMotion(closing / 4) : 1 - smoothMotion((closing - 4) / 7)
  const pose = expression.pose
  const lid = (value: number) => clamp(clamp(value + clamp(pose?.lids ?? 0)) + blink)
  const brow = (value: number) => clamp(value + (pose?.brows ?? 0) + intent.react * 0.5, -1, 1)
  const previous = reset ? undefined : state.face.responses
  const { gaze, eyeGaze, eyes, head } = followGaze(frame, previous, { x, y }, intent, target)
  const { lids, browLift } = expression
  const follow = (key: ExpressionChannel, value: number) =>
    previous ? stepSecondOrder(previous[key], value, expressionSettings, secondsFromTicks(1)) : secondOrderState(value)
  const responses = {
    eyes,
    head,
    brows: follow('brows', brow(expression.brows)),
    left: follow('left', brow(browLift?.left ?? expression.brows)),
    right: follow('right', brow(browLift?.right ?? expression.brows)),
    poseBrows: follow('poseBrows', pose?.brows ?? 0),
    cheeks: follow('cheeks', pose?.cheeks ?? 0),
    corners: follow('corners', pose?.corners ?? 0),
  }
  const brows = control(responses.poseBrows)
  const cheeks = control(responses.cheeks)
  const corners = control(responses.corners)
  const visible = pose || brows || cheeks || corners
  state.face = {
    responses,
    gaze,
    ...(visible && { pose: { brows, cheeks, corners, lids: pose?.lids ?? 0 } }),
    ...(target || pose?.lids || expression.pupil !== undefined ? { pupil: clamp(expression.pupil ?? 0.5) } : {}),
    eyeGaze,
    blink: clamp(expression.blink + blink, 0, 1),
    lids: { left: lid(lids?.left ?? expression.blink), right: lid(lids?.right ?? expression.blink) },
    browLift: { left: control(responses.left), right: control(responses.right) },
    brows: control(responses.brows),
    jawDrop: clamp(expression.jawDrop ?? expression.mouth),
    round: clamp(expression.round ?? 0),
    mouth: clamp(expression.mouth, 0, 1),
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
