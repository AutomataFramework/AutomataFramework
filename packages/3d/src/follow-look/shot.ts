import { add3D, scale3D, subtract3D } from '@automataframework/core'
import { forward } from '../cameras/angles.ts'
import type { Shot } from '../cameras/camera.ts'
import type { CameraSettings } from '../camera-content/settings.ts'
import { defaults, type FollowLookCamera } from './state.ts'

/**
 * Places the eye without changing the simulation. Reduced motion omits dip and widening.
 * @param camera - Latest tracking state.
 * @param settings - Lens and arm settings.
 * @param motion - Full, reduced or minimal motion.
 */
export function followLookShot(camera: FollowLookCamera, settings: CameraSettings = defaults, motion: 0 | 1 | 2 = 0) {
  const { mode, yaw, pitch, pivot3D, arm } = camera
  const direction = forward(yaw, pitch)
  const first = mode === 'firstPerson'
  const position3D = first
    ? add3D(
        pivot3D.value3D,
        camera.eye?.offset3D ?? { x: 0, y: settings.firstPerson.neckUp, z: -settings.firstPerson.neckForward },
      )
    : subtract3D(pivot3D.value3D, scale3D(direction, arm.value))
  if (!motion) position3D.y += camera.dip.value
  if (mode === 'shoulder') position3D.y = Math.max(camera.floorY + 0.25, position3D.y)
  const lens = settings.projection ?? settings[mode].projection
  const base = lens?.type === 'perspective' ? lens.fieldOfView : settings[mode].fieldOfView
  const fieldOfView = base + (motion ? 0 : camera.widen.value)
  const shot: Shot = {
    position3D,
    target3D: first || !arm.value ? add3D(position3D, direction) : { ...pivot3D.value3D },
    fieldOfView: first ? Math.min(80, settings.firstPerson.fieldOfViewMost, fieldOfView) : fieldOfView,
  }
  return {
    ...shot,
    shakeMode: first ? ('rotate' as const) : ('offset' as const),
    shakeRoom: first ? settings.firstPerson.armRadius : settings.shoulder.armRadius,
    shakeShare: motion === 0 ? 1 : motion === 1 ? 0.5 : 0,
  }
}
