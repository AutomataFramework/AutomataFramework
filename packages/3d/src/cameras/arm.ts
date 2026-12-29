import { stepSecondOrder, secondsFromTicks, type Vector3D, type WorldQuery3D } from '@automataframework/core'
import { cameraSweep } from './collision.ts'
import type { CameraSettings, CameraTarget } from '../camera-content/settings.ts'

type Shoulder = CameraSettings['shoulder']
/** Tracks the camera arm's reach, speed and collision tier. */
export type SpringArm = { tier: keyof Shoulder['tiers']; length: number; velocity: number; extendedReach?: number }

function extend(arm: SpringArm, target: number) {
  const spring = stepSecondOrder(
    { value: arm.length, velocity: arm.velocity, previousTarget: target },
    target,
    { frequency: 3.5, dampingRatio: 1 },
    secondsFromTicks(1),
  )
  arm.length = spring.value
  arm.velocity = spring.velocity
}

/**
 * Advance one tick from the pivot along the camera's backward unit vector.
 * @param arm - Arm state to advance.
 * @param pivot3D - Origin of the arm.
 * @param backward3D - Unit direction away from the subject.
 * @param target - Tracked body to ignore.
 * @param query - World queries for camera collisions.
 * @param settings - Shoulder tiers, radius and collision layers.
 * @param fadeable - Owners that can fade out of the way.
 */
export function springArm(
  arm: SpringArm,
  pivot3D: Vector3D,
  backward3D: Vector3D,
  target: Pick<CameraTarget, 'body'>,
  query: WorldQuery3D | null,
  settings: Shoulder,
  fadeable: readonly string[] = [],
) {
  if (arm.tier === 'far' && arm.length > settings.tiers.far) arm.extendedReach ??= arm.length
  const length = shoulderReach(arm, pivot3D, backward3D, target, query, settings, fadeable)
  if (query && arm.length < length) extend(arm, length)
  if (!query || arm.length >= length) {
    arm.length = length
    arm.velocity = 0
  }
  return arm
}

export function shoulderReach(
  arm: Pick<SpringArm, 'tier' | 'extendedReach'>,
  pivot3D: Vector3D,
  backward3D: Vector3D,
  target: Pick<CameraTarget, 'body'>,
  query: WorldQuery3D | null,
  { tiers, armRadius, armMask, armLeast, give, restTier }: Shoulder,
  fadeable: readonly string[] = [],
) {
  const rest = arm.extendedReach ? 'far' : restTier
  const reach = arm.extendedReach ?? tiers[rest]
  const stops = arm.extendedReach ? { near: tiers.near, middle: (tiers.near + reach) / 2, far: reach } : tiers
  const wanted3D = {
    x: pivot3D.x + backward3D.x * reach,
    y: pivot3D.y + backward3D.y * reach,
    z: pivot3D.z + backward3D.z * reach,
  }
  const { hit, distance } = cameraSweep(
    query,
    pivot3D,
    wanted3D,
    armRadius,
    {
      mask: armMask,
      skip: [target.body, ...fadeable],
    },
    armLeast,
  )
  const middle = stops.middle + (arm.tier === 'near' ? give : 0)
  const far = stops.far + (arm.tier === 'far' ? 0 : give)
  if (!hit) arm.tier = rest
  else if (rest === 'far' && hit.distance >= far) arm.tier = 'far'
  else if (hit.distance >= middle) arm.tier = 'middle'
  else arm.tier = 'near'

  return hit ? Math.min(stops[arm.tier], distance) : reach
}
