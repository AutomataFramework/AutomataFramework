import type { Simulation, WorldQuery3D } from '@automataframework/core'
import { createFollowLookCamera, defaults, type FollowLookCamera, type FollowLookInput } from '../follow-look/state.ts'
import { stepFollowLookCamera } from '../follow-look/follow.ts'
import { followLookShot } from '../follow-look/shot.ts'

/**
 * Starts a first-person camera at rest.
 * @param settings - Camera tuning.
 */
export function createFirstPersonCamera(settings = defaults): FollowLookCamera {
  return createFollowLookCamera('firstPerson', settings)
}

/**
 * Follows the subject at eye height for one tick.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous first-person state.
 * @param input - Subject and look controls.
 * @param query - World queries, or null in open space.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function stepFirstPersonCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): FollowLookCamera {
  return stepFollowLookCamera(simulation, camera, input, query, tick, settings)
}

/**
 * Frames the view from the subject's eyes.
 * @param camera - Updated first-person state.
 * @param settings - Camera tuning.
 * @param motion - Motion reduction level.
 */
export function firstPersonShot(camera: FollowLookCamera, settings = defaults, motion: 0 | 1 | 2 = 0) {
  return followLookShot(camera, settings, motion)
}
