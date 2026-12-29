import { clamp, inverseLerp, stepSecondOrder } from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'
import { seconds, type FollowLookCamera, type FollowLookInput } from './state.ts'

import { landingResponse } from '../cameras/sway/response.ts'

export function stepFeel(camera: FollowLookCamera, input: FollowLookInput, speed: number, settings: CameraSettings) {
  const { mode } = camera
  const { most, from, full, response } = settings[mode].dip
  const depth = most * clamp(inverseLerp(from, full, input.target.landed))
  const dip = landingResponse(camera.dip, depth, response)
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
