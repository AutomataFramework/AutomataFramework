import { add3D, scale3D, secondOrderState, stepSecondOrder, type WorldQuery3D } from '@automataframework/core'
import type { CameraSettings } from '../camera-content/settings.ts'
import { forward } from '../cameras/angles.ts'
import { shoulderReach } from '../cameras/arm.ts'
import { cameraSweep } from '../cameras/collision.ts'
import { seconds, type FollowLookCamera, type FollowLookInput } from './state.ts'

export function stepArm(
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  settings: CameraSettings,
) {
  const {
    mode,
    arm,
    yaw,
    pitch,
    pivot3D: { value3D: pivot },
  } = camera
  if (mode === 'firstPerson') return secondOrderState()
  const { shoulder, orbit } = settings
  const backward = scale3D(forward(yaw, pitch), -1)
  let reach = orbit.distance
  if (mode === 'shoulder') reach = shoulderReach(camera, pivot, backward, input.target, query, shoulder, input.fadeable)
  else {
    const wanted = add3D(pivot, scale3D(backward, reach))
    const skip = [input.target.body]
    for (let skipped = 0; skipped <= 4; skipped++) {
      const { hit, distance } = cameraSweep(
        query,
        pivot,
        wanted,
        shoulder.armRadius,
        { mask: shoulder.armMask, skip },
        shoulder.armLeast,
      )
      if (!hit) break
      if (skipped === 4 || !input.fadeable?.includes(hit.body)) {
        reach = distance
        break
      }
      skip.push(hit.body)
    }
  }
  if (arm.value >= reach) return secondOrderState(reach)
  const next = stepSecondOrder(arm, reach, settings.arm.recoverResponse, seconds)
  return next.value >= reach ? secondOrderState(reach) : next
}
