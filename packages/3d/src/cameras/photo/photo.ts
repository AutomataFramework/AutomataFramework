import {
  add3D,
  clamp,
  cross,
  distance3D,
  length3D,
  normalize3D,
  scale3D,
  subtract3D,
  type Vector2D,
  type Vector3D,
  type WorldQuery3D,
} from '@automataframework/core'
import type { CameraPose, CameraRig } from '../../camera-content/requests.ts'
import type { CameraSettings } from '../../camera-content/settings.ts'
import { forward, shorterTurn } from '../angles.ts'
import { cameraSweep } from '../sweep.ts'

/** A renderer's independent copy of the shot, with roll in degrees and exposure in stops. */
export type PhotoCamera = {
  pose: CameraPose
  roll: number
  focusDistance: number
  focusStrength: number
  exposure: number
  filter: string
}
export type PhotoSettings = Pick<PhotoCamera, 'filter' | 'exposure'>
/** Horizontal motion, vertical lift and stick input for one frame of flight. */
export type PhotoPush = { move: Vector2D; rise: number; look: Vector2D }

/**
 * Starts a photo at the rig's current pose without changing the saved camera.
 * @param rig - Camera to copy.
 */
export function openPhotoCamera(rig: CameraRig): PhotoCamera {
  const pose = structuredClone(rig.pose)
  return {
    pose,
    roll: 0,
    focusDistance: clamp(distance3D(pose.position3D, pose.target3D), 0.5, 50),
    focusStrength: 0,
    exposure: 0,
    filter: 'none',
  }
}

/**
 * Turns and moves the photo camera inside its reach, stopping even at walls the rig fades.
 * @param camera - Photo to update.
 * @param push - Movement and look input.
 * @param seconds - Elapsed frame time in seconds.
 * @param anchor3D - Centre of the allowed sphere.
 * @param query - World to sweep, or null for unobstructed flight.
 * @param settings - Look speed, reach and collision settings.
 */
export function flyPhotoCamera(
  camera: PhotoCamera,
  { move, rise, look }: PhotoPush,
  seconds: number,
  anchor3D: Vector3D,
  query: WorldQuery3D | null,
  settings: CameraSettings,
): PhotoCamera {
  const { stickSpeed, flipVertical } = settings.look
  const { radius, speed } = settings.photo
  const { armRadius, armMask } = settings.shoulder
  const { pose } = camera
  pose.yaw = shorterTurn(0, pose.yaw + look.x * stickSpeed.x * seconds)
  pose.pitch = clamp(pose.pitch + look.y * stickSpeed.y * seconds * (flipVertical ? 1 : -1), -90, 90)
  const { x, z } = normalize3D(forward(pose.yaw))
  const push = { x: -z * move.x - x * move.y, y: rise, z: x * move.x - z * move.y }
  const from = pose.position3D
  const wanted = add3D(from, scale3D(push, speed * seconds))
  const offset = subtract3D(wanted, anchor3D)
  const reach = length3D(offset)
  const bounded = reach > radius ? add3D(anchor3D, scale3D(offset, radius / reach)) : wanted
  const { hit, distance } = cameraSweep(query, from, bounded, armRadius, { mask: armMask })
  pose.position3D = hit ? add3D(from, scale3D(normalize3D(subtract3D(bounded, from)), distance)) : bounded
  pose.target3D =
    look.x || look.y
      ? add3D(pose.position3D, scale3D(forward(pose.yaw, pose.pitch), distance3D(from, pose.target3D)))
      : add3D(pose.target3D, subtract3D(pose.position3D, from))
  return camera
}

/**
 * Updates the lens and photo settings. An unknown filter leaves the camera unchanged.
 * @param camera - Photo to update.
 * @param patch - Roll and field of view in degrees, focus distance in metres, strength, exposure or filter.
 */
export function setPhotoCamera(
  camera: PhotoCamera,
  patch: Partial<Omit<PhotoCamera, 'pose'>> & { fieldOfView?: number },
): PhotoCamera {
  const { roll, focusDistance, focusStrength, exposure, filter } = { ...camera, ...patch }
  if (!['none', 'mono', 'sepia', 'warm', 'cool', 'vivid'].includes(filter))
    throw Error('Choose a filter from the photo filter list.')
  if (patch.fieldOfView !== undefined)
    camera.pose.projection = { type: 'perspective', fieldOfView: clamp(patch.fieldOfView, 20, 100) }
  camera.roll = clamp(roll, -90, 90)
  camera.focusDistance = clamp(focusDistance, 0.5, 50)
  camera.focusStrength = clamp(focusStrength)
  camera.exposure = clamp(exposure, -2, 2)
  camera.filter = filter
  return camera
}

export function photoShot({ pose, roll }: Pick<PhotoCamera, 'pose' | 'roll'>) {
  const up = forward(pose.yaw, pose.pitch + 90)
  const right = cross(forward(pose.yaw, pose.pitch), up)
  const { x, z } = forward(roll)
  return { ...pose, up3D: add3D(scale3D(up, -z), scale3D(right, x)) }
}
