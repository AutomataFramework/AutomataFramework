import { add3D, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { smooth } from '../cloth/tube.ts'
import { clearPoint, type Segment } from '../garment-support/support.ts'
import type { GarmentSupports } from '../garment-contact/worn.ts'
import type { Scalp3D } from './scalp.ts'

/** Spread a tip's deflection up the lock before making the folded strip. */
export function bend(path: Vector3D[], collars: Segment[], gap: number) {
  let shift = { x: 0, y: 0, z: 0 }
  for (let i = path.length - 1; i >= 0; i--) {
    const point = path[i]!
    const moved = add3D(point, scale3D(shift, 0.5))
    path[i] = clearPoint(moved, collars, gap)
    shift = subtract3D(path[i]!, point)
  }
}

type Hat = NonNullable<GarmentSupports['hat']>

// Keep the next row inside the opening so a straight card edge cannot cut across the lip.
function release(height: number, y: number) {
  return smooth((height - y - 0.012) / 0.03)
}

export function fullness(scalp: Scalp3D, hat: Hat, point: Vector3D) {
  return release(hat.brim(scalp.center, point).height, point.y)
}

export function press(scalp: Scalp3D, hat: Hat, point: Vector3D, fold: number) {
  const offset = subtract3D(point, scalp.center)
  const ray = normalize3D(offset)
  const { height, radius } = hat.brim(scalp.center, point)
  const flat = Math.sqrt(ray.x * ray.x + ray.z * ray.z)
  const opening = flat ? radius / flat : Infinity
  const distance = length3D(offset)
  const inside = Math.min(hat.inside(scalp.center, ray), opening) - fold
  const tucked = Math.min(distance, inside)
  const eased = tucked + (distance - tucked) * release(height, point.y)
  return scalp.at(ray, Math.max(scalp.bulk(ray) + 0.001, eased))
}
