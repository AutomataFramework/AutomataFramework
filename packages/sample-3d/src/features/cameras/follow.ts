import { readLook, stepShoulderCamera, type ShoulderCamera } from '@automataframework/3d/scene'
import { type Simulation, wasPressed } from '@automataframework/core'
import { capsuleCameraTarget, worldQuery3D, type FloatingCapsule3D } from '@automataframework/physics'
import type { Settings } from '../settings/settings.ts'

export function follow(
  simulation: Simulation,
  camera: ShoulderCamera,
  capsule: FloatingCapsule3D,
  tick: number,
  settings: Settings,
) {
  const target = capsuleCameraTarget(simulation, capsule)
  return stepShoulderCamera(
    simulation,
    camera,
    { look: readLook(simulation), recenter: wasPressed(simulation, 'recenter'), target },
    worldQuery3D(simulation),
    tick,
    settings.cameras,
  )
}
