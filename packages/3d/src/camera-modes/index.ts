export {
  createFollowLookCamera,
  followTarget,
  switchFollowLookMode,
  upgradeFollowLookCamera,
  type FollowLookCamera,
  type FollowLookInput,
} from '../follow-look/state.ts'
import type { Simulation, WorldQuery3D } from '@automataframework/core'
import { defaults, type FollowLookCamera, type FollowLookInput } from '../follow-look/state.ts'
import { stepFollowLookCamera as stepThirdPerson } from '../follow-look/follow.ts'
import { followLookShot as thirdPersonShot } from '../follow-look/shot.ts'
import { firstPersonShot, stepFirstPersonCamera } from '../follow-look/first-person/index.ts'

/**
 * Advances a follow camera by one tick. Store the returned state for the next tick.
 * @param simulation - Game receiving compass events.
 * @param camera - Previous tracking state.
 * @param input - Subject and controls for this tick.
 * @param query - World queries, or null in open space.
 * @param tick - Current simulation tick.
 * @param settings - Camera tuning.
 */
export function stepFollowLookCamera(
  simulation: Simulation,
  camera: FollowLookCamera,
  input: FollowLookInput,
  query: WorldQuery3D | null,
  tick: number,
  settings = defaults,
): FollowLookCamera {
  const step = camera.mode === 'firstPerson' ? stepFirstPersonCamera : stepThirdPerson
  return step(simulation, camera, input, query, tick, settings)
}

/**
 * Places the eye without changing the simulation. Reduced motion omits dip and widening.
 * @param camera - Latest tracking state.
 * @param settings - Lens and arm settings.
 * @param motion - Full, reduced or minimal motion.
 */
export function followLookShot(camera: FollowLookCamera, settings = defaults, motion: 0 | 1 | 2 = 0) {
  const shot = camera.mode === 'firstPerson' ? firstPersonShot : thirdPersonShot
  return shot(camera, settings, motion)
}
export * from './orbit.ts'
export {
  createShoulderCamera,
  stepShoulderCamera,
  updateShoulderCamera,
  shoulderShot,
  moveDirection,
  type ShoulderCamera,
} from './shoulder.ts'
export {
  createFirstPersonCamera,
  stepFirstPersonCamera,
  firstPersonShot,
  firstPersonHiddenRegions,
} from '../follow-look/first-person/index.ts'
export * from './turntable.ts'
