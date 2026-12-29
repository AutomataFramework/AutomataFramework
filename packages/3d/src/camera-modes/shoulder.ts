import { type Simulation, type WorldQuery3D, type Vector2D, type Vector3D } from '@automataframework/core'
import { type CameraSettings } from '../camera-content/settings.ts'
import { createFollowLookCamera, defaults, type FollowLookCamera, type FollowLookInput } from '../follow-look/state.ts'
import { stepFollowLookCamera } from '../follow-look/follow.ts'
import { followLookShot } from '../follow-look/shot.ts'
import { forward } from '../cameras/angles.ts'
import { stepLook } from '../follow-look/look.ts'

/** Turn a two-axis movement input into a horizontal world vector relative to the camera.
 * @param push - Horizontal and vertical input.
 * @param yaw - Camera heading in degrees.
 * @param into - Optional vector to reuse for the result.
 * @example `moveDirection({ x, y }, camera.yaw)`
 */
export function moveDirection(push: Vector2D, yaw: number, into?: Vector3D): Vector3D {
  const { x, z } = forward(yaw)
  const direction = into ?? { x: 0, y: 0, z: 0 }
  direction.x = -z * push.x - x * push.y
  direction.y = 0
  direction.z = x * push.x - z * push.y
  return direction
}

export function turnShoulder(
  camera: FollowLookCamera,
  input: FollowLookInput,
  tick: number,
  settings: CameraSettings,
  query: WorldQuery3D | null,
) {
  Object.assign(camera, stepLook({ ...camera, mode: 'firstPerson' }, input, query, tick, settings))
}
type Sample = { value: number; velocity: number }
/** Tracking and aim state for the shoulder view. */
export type ShoulderCamera = FollowLookCamera & {
  length: number
  speed: Vector2D
  height: Sample
  leadX: Sample
  leadZ: Sample
}

// Older stores copy these fields before calling the in-place update.
function shoulderState(camera: FollowLookCamera): ShoulderCamera {
  const { look, anchor, lead3D, arm } = camera
  return {
    ...camera,
    length: arm.value,
    speed: { x: look.stickSpeed, y: look.verticalSpeed },
    height: { value: anchor.value, velocity: anchor.velocity },
    leadX: { value: lead3D.value3D.x, velocity: lead3D.velocity3D.x },
    leadZ: { value: lead3D.value3D.z, velocity: lead3D.velocity3D.z },
  }
}

/**
 * Starts the shoulder camera at rest.
 * @param settings - Camera settings or the shoulder block.
 * @example `createShoulderCamera(cameraSettings)`
 */
export function createShoulderCamera(settings: CameraSettings | CameraSettings['shoulder'] = defaults): ShoulderCamera {
  return shoulderState(
    createFollowLookCamera('shoulder', 'orbit' in settings ? settings : { ...defaults, shoulder: settings }),
  )
}

/**
 * Advances the shoulder camera without changing the previous state.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous tracking state.
 * @param input - Target and look controls.
 * @param query - World queries, or null for an unobstructed view.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 * @example `const next = stepShoulderCamera(simulation, camera, input, query, gameTick(simulation))`
 */
export function stepShoulderCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): ShoulderCamera {
  return shoulderState(stepFollowLookCamera(simulation, camera, input, query, tick, settings))
}

/**
 * Advances the shoulder camera in place. Legacy: prefer stepShoulderCamera.
 * @param simulation - Game receiving compass events.
 * @param camera - State to update.
 * @param input - Target and look controls.
 * @param query - World queries, or null for an unobstructed view.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 * @example `updateShoulderCamera(simulation, camera, input, query, gameTick(simulation), cameraSettings)`
 */
export function updateShoulderCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): ShoulderCamera {
  return Object.assign(camera, stepShoulderCamera(simulation, camera, input, query, tick, settings))
}

/**
 * Frames the shoulder view for rendering.
 * @param camera - Updated tracking state.
 * @param settings - Camera tuning.
 * @param motion - Motion reduction level.
 * @example `shoulderShot(camera, cameraSettings, motionLevel(renderer))`
 */
export function shoulderShot(camera: FollowLookCamera, settings = defaults, motion: 0 | 1 | 2 = 0) {
  return followLookShot(camera, settings, motion)
}
