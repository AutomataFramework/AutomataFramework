import { springToward, secondsFromTicks, type Vector3D, type WorldQuery3D } from '@automataframework/core'
import { cameraSweep3D } from '../camera-collision/sweep.ts'
import type { CameraSettings3D, CameraTarget3D } from '../camera-settings/settings.ts'

type Shoulder = CameraSettings3D['shoulder']
export type SpringArm3D = { tier: keyof Shoulder['tiers']; length: number; velocity: number }

function extend(arm: SpringArm3D, target: number) {
  const spring = springToward(
    { value: arm.length, velocity: arm.velocity },
    target,
    { speed: 3, bounce: 0 },
    secondsFromTicks(1),
  )
  arm.length = spring.value
  arm.velocity = spring.velocity
}

/** Advance one tick from the pivot along the camera's backward unit vector. */
export function springArm3D(
  arm: SpringArm3D,
  pivot3D: Vector3D,
  backward3D: Vector3D,
  target: Pick<CameraTarget3D, 'body'>,
  query: WorldQuery3D | null,
  { tiers, armRadius, armMask, armLeast, give }: Shoulder,
  fadeable: readonly string[] = [],
) {
  const wanted3D = {
    x: pivot3D.x + backward3D.x * tiers.far,
    y: pivot3D.y + backward3D.y * tiers.far,
    z: pivot3D.z + backward3D.z * tiers.far,
  }
  const { hit, distance } = cameraSweep3D(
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
  const middle = tiers.middle + (arm.tier === 'near' ? give : 0)
  const far = tiers.far + (arm.tier === 'far' ? 0 : give)
  if (!hit || hit.distance >= far) arm.tier = 'far'
  else if (hit.distance >= middle) arm.tier = 'middle'
  else arm.tier = 'near'

  const length = hit ? Math.min(tiers[arm.tier], distance) : tiers.far
  if (query && arm.length < length) extend(arm, length)
  if (!query || arm.length >= length) {
    arm.length = length
    arm.velocity = 0
  }
  return arm
}
