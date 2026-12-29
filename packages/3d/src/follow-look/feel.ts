import { clamp, inverseLerp, stepSecondOrder } from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'
import { seconds, type FollowLookCamera, type FollowLookInput } from './state.ts'

const tau = 6.283185307179586
// oxlint-disable-next-line oxc/approx-constant -- Literal impulse scale required for replay.
const impulseScale = 2.718281828459045

export function stepFeel(camera: FollowLookCamera, input: FollowLookInput, speed: number, settings: CameraSettings) {
  const { mode } = camera
  const { most, from, full, response } = settings[mode].dip
  const depth = most * clamp(inverseLerp(from, full, input.target.landed))
  let dip = { ...camera.dip, velocity: camera.dip.velocity - depth * tau * response.frequency * impulseScale }
  // Four fixed samples keep the default peak on the third tick.
  for (let sample = 0; sample < 4; sample++) dip = stepSecondOrder(dip, 0, response, seconds / 4)
  dip.value = clamp(dip.value, -most, 0)
  const { shoulder, firstPerson, feel } = settings
  const share = clamp(inverseLerp(shoulder.widenFrom, shoulder.widenFull, speed))
  const widenMost = mode === 'firstPerson' ? firstPerson.sprintWiden : settings[mode].widenMost
  const target = share * widenMost + (input.widen ?? 0)
  const widen = stepSecondOrder(
    camera.widen,
    target,
    mode === 'firstPerson' ? firstPerson.sprintResponse : feel.widenResponse,
    seconds,
  )
  return { dip, widen }
}
