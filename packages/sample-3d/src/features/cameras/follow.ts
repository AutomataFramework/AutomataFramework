import { readLook3D, updateShoulderCamera3D, type ShoulderCamera3D } from '@automataframework/3d/scene'
import { wasPressed } from '@automataframework/core'
import { bodyVelocity3D, bodyPosition3D, worldQuery3D, type FloatingCapsule3D } from '@automataframework/physics'
import type { Settings } from '../settings/settings.ts'

export function follow(camera: ShoulderCamera3D, capsule: FloatingCapsule3D, tick: number, settings: Settings) {
  const { id, facing3D, grounded } = capsule
  const target = {
    body: id,
    position3D: bodyPosition3D(id),
    velocity3D: bodyVelocity3D(id),
    facing3D,
    grounded,
    landed: 0,
  }
  updateShoulderCamera3D(
    camera,
    { look: readLook3D(), recenter: wasPressed('recenter'), target },
    worldQuery3D(),
    tick,
    settings.cameras,
  )
}
