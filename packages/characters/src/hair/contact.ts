import { add3D, dot, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { mix3D } from '../cloth/tube.ts'
import { clearPoint, type Segment } from '../garment-support/support.ts'
import type { GarmentSupports } from '../garment-support/worn.ts'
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

/** Resample the surviving length so wisps keep their place on the same ridge. */
export function trim(path: Vector3D[], brimY: number) {
  const stop = path.findIndex((p) => p.y < brimY)
  if (stop < 0) return path
  if (!stop) return []
  const a = path[stop - 1]!,
    b = path[stop]!
  const end = stop - 1 + (a.y - brimY) / (a.y - b.y)
  if (end <= 0) return []
  return path.map((_, row) => {
    const at = (end * row) / (path.length - 1)
    const i = Math.floor(at)
    return mix3D(path[i]!, path[i + 1]!, at - i)
  })
}

export function press(scalp: Scalp3D, hat: NonNullable<GarmentSupports['hat']>, point: Vector3D, fold: number) {
  const origin = { ...scalp.center, y: hat.brimY }
  const offset = subtract3D({ ...point, y: Math.max(point.y, hat.brimY) }, origin)
  const ray = normalize3D(offset)
  const limit = Math.max(0, hat.inside(origin, ray) - fold)
  const pressed = add3D(origin, scale3D(ray, Math.min(length3D(offset), limit)))
  const direction = normalize3D(subtract3D(pressed, scalp.center))
  const floor = scalp.bulk(direction) + 0.001
  const skin = scalp.at(direction, floor)
  return dot(subtract3D(skin, pressed), direction) > 0 ? skin : pressed
}
