import { add3D, secondsFromTicks, springToward, subtract3D, type Vector3D } from '@automataframework/core'
import type { Shot3D } from '../camera/camera.ts'
import { compassTurned3D, forward3D, yaw3D, pitch3D } from '../camera-angles/angles.ts'
import { cameras3D, type CameraTarget3D } from '../camera-settings/settings.ts'
import { nearestOnRail3D, railPoint3D, type Rail3D } from '../rail/rail.ts'

const defaults = cameras3D()
export type RailSettings3D = { aim?: 'fixed' | 'target'; headHeight?: number; fieldOfView?: number }
export type RailCamera3D = ReturnType<typeof createRailCamera3D>
export function createRailCamera3D() {
  return {
    along: 0,
    velocity: 0,
    position3D: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    compassYaw: 0,
    direction3D: forward3D(0),
    up3D: null as Vector3D | null,
    fieldOfView: defaults.shoulder.fieldOfView,
  }
}

export function updateRailCamera3D(
  camera: RailCamera3D,
  { target }: { target: Pick<CameraTarget3D, 'position3D'>; look?: unknown },
  rail: Rail3D,
  _tick: number,
  { aim, headHeight = defaults.shoulder.headHeight, fieldOfView = defaults.shoulder.fieldOfView }: RailSettings3D = {},
) {
  const spring = { value: camera.along, velocity: camera.velocity }
  springToward(spring, nearestOnRail3D(rail, target.position3D), { speed: 1.5, bounce: 0 }, secondsFromTicks(1))
  camera.along = spring.value
  camera.velocity = spring.velocity
  camera.position3D = railPoint3D(rail, camera.along)
  const direction =
    aim === 'fixed' ? (rail.forward3D ?? forward3D(0)) : subtract3D(target.position3D, camera.position3D)
  if (aim !== 'fixed') direction.y += headHeight
  camera.yaw = yaw3D(direction)
  camera.pitch = pitch3D(direction)
  camera.direction3D = aim === 'fixed' ? { ...direction } : forward3D(camera.yaw, camera.pitch)
  camera.up3D = aim === 'fixed' && rail.up3D ? { ...rail.up3D } : null
  camera.fieldOfView = fieldOfView
  compassTurned3D(camera, camera.yaw)
}

export function railShot3D({ position3D, direction3D, up3D, fieldOfView }: RailCamera3D): Shot3D {
  return {
    position3D: { ...position3D },
    target3D: add3D(position3D, direction3D),
    fieldOfView,
    ...(up3D ? { up3D: { ...up3D } } : {}),
  }
}
