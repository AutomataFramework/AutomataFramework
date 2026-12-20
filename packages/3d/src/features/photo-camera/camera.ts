import {
  add3D,
  clamp,
  cross3D,
  dot3D,
  length3D,
  normalize3D,
  subtract3D,
  type Vector2D,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import type { Shot3D } from '../camera/camera.ts'
import { forward3D, pitch3D, shorterTurn3D, yaw3D } from '../camera-angles/angles.ts'
import { cameraSweep3D } from '../camera-collision/sweep.ts'
import { cameras3D } from '../camera-settings/settings.ts'

const defaults = cameras3D()
export type PhotoCamera3D = ReturnType<typeof createPhotoCamera3D>
export type PhotoPush3D = { move: Vector2D; rise: number; look: Vector2D }

function scaled({ x, y, z }: Vector3D, scale: number) {
  return { x: x * scale, y: y * scale, z: z * scale }
}

export function createPhotoCamera3D(shot: Shot3D) {
  const direction = subtract3D(shot.target3D, shot.position3D)
  const distance = length3D(direction)
  return {
    shot: structuredClone(shot),
    yaw: yaw3D(direction),
    pitch: pitch3D(direction),
    distance,
    settings: {
      roll: 0,
      fieldOfView: shot.fieldOfView ?? 50,
      focusDistance: clamp(distance, 0.5, 50),
      focusStrength: 0,
      exposure: 0,
      filter: 'none',
    },
  }
}

export function flyPhotoCamera3D(
  camera: PhotoCamera3D,
  { move, rise, look }: PhotoPush3D,
  seconds: number,
  anchor3D: Vector3D,
  query: WorldQuery3D | null,
  { look: { stickSpeed, flipVertical }, shoulder: { armRadius, armMask }, photo: { radius, speed } } = defaults,
) {
  camera.yaw = shorterTurn3D(0, camera.yaw + look.x * stickSpeed.x * seconds)
  camera.pitch = clamp(camera.pitch + look.y * stickSpeed.y * seconds * (flipVertical ? 1 : -1), -90, 90)
  const { x, z } = normalize3D(forward3D(camera.yaw))
  const push = { x: -z * move.x - x * move.y, y: rise, z: x * move.x - z * move.y }
  const shot = camera.shot
  const from = shot.position3D
  const wanted = add3D(from, scaled(push, speed * seconds))
  const offset = subtract3D(wanted, anchor3D)
  const reach = length3D(offset)
  const bounded = reach > radius ? add3D(anchor3D, scaled(offset, radius / reach)) : wanted
  const { hit, distance } = cameraSweep3D(query, from, bounded, armRadius, { mask: armMask })
  shot.position3D = hit ? add3D(from, scaled(normalize3D(subtract3D(bounded, from)), distance)) : bounded
  if (look.x || look.y) {
    shot.target3D = add3D(shot.position3D, scaled(forward3D(camera.yaw, camera.pitch), camera.distance))
    shot.up3D = forward3D(camera.yaw, camera.pitch + 90)
  } else {
    shot.target3D = add3D(shot.target3D, subtract3D(shot.position3D, from))
  }
  return camera
}

export function photoShot3D({ shot, settings }: PhotoCamera3D): Shot3D {
  const result = structuredClone(shot)
  if (settings.fieldOfView !== (shot.fieldOfView ?? 50)) result.fieldOfView = settings.fieldOfView
  if (settings.roll) {
    const forward = normalize3D(subtract3D(shot.target3D, shot.position3D))
    const up = shot.up3D ?? { x: 0, y: 1, z: 0 }
    const { x, z } = forward3D(settings.roll)
    const around = scaled(cross3D(forward, up), x)
    const along = scaled(forward, dot3D(forward, up) * (1 + z))
    result.up3D = add3D(add3D(scaled(up, -z), around), along)
  }
  return result
}
