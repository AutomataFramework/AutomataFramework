import { type Simulation, type WorldQuery3D } from '@automataframework/core'
import { cameras3D, type CameraSettings } from '../camera-content/settings.ts'
import { createFollowLookCamera, defaults, type FollowLookCamera, type FollowLookInput } from '../follow-look/state.ts'
import { stepFollowLookCamera } from '../follow-look/follow.ts'
import { followLookShot } from '../follow-look/shot.ts'
export {
  createFollowLookCamera,
  followTarget,
  switchFollowLookMode,
  upgradeFollowLookCamera,
  type FollowLookCamera,
  type FollowLookInput,
} from '../follow-look/state.ts'
export { stepFollowLookCamera } from '../follow-look/follow.ts'
export { followLookShot } from '../follow-look/shot.ts'
export { stepShoulderCamera } from './shoulder.ts'
/** Controls how an orbit camera turns and frames its target. */
export type OrbitSettings = CameraSettings['orbit']
/**
 * Validates orbit settings and fills in defaults.
 * @param data - Orbit configuration to read.
 */
export function orbitCamera(data: unknown): OrbitSettings {
  return cameras3D({ orbit: data }).orbit
}
/** Tracking and aim state for the orbit view. */
export type OrbitCamera = FollowLookCamera

/**
 * Starts the orbit camera at rest.
 * @param settings - Orbit and shoulder settings.
 */
export function createOrbitCamera(settings: Pick<CameraSettings, 'orbit' | 'shoulder'> = defaults): FollowLookCamera {
  return createFollowLookCamera('orbit', { ...defaults, ...settings })
}

/**
 * Advances the orbit camera without changing the previous state.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous tracking state.
 * @param input - Target and look controls.
 * @param query - World queries, or null for an unobstructed view.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function stepOrbitCamera(
  simulation: Simulation,
  camera: OrbitCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): FollowLookCamera {
  return stepFollowLookCamera(simulation, camera, input, query, tick, settings)
}

/**
 * Advances the orbit camera in place. Legacy: prefer stepOrbitCamera.
 * @param simulation - Game receiving compass events.
 * @param camera - State to update.
 * @param input - Target and look controls.
 * @param query - World queries, or null for an unobstructed view.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function updateOrbitCamera(
  simulation: Simulation,
  camera: OrbitCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): OrbitCamera {
  return Object.assign(camera, stepOrbitCamera(simulation, camera, input, query, tick, settings))
}

/**
 * Frames the orbit view for rendering.
 * @param camera - Updated tracking state.
 * @param settings - Camera tuning.
 * @param motion - Motion reduction level.
 */
export function orbitShot(camera: OrbitCamera, settings = defaults, motion: 0 | 1 | 2 = 0) {
  return followLookShot(camera, settings, motion)
}
