import { clamp, length3D, smoothStep, subtract3D, type Vector3D } from '@automataframework/core'
import type { Atmosphere } from '../appearance/types.ts'
import { blendAtmosphere } from '../appearance/weather.ts'
import { transform, type Matrix4 } from '../geometry/matrix.ts'
import type { AtmosphereVolume } from '../scene/volumes/atmosphere.ts'

/** A resolved volume centred at position3D, or transformed from world space by inverse. */
export type AtmosphereOverride = Omit<AtmosphereVolume, 'atmosphere' | 'groups'> & {
  readonly id: string
  readonly atmosphere: Atmosphere
  readonly groups: readonly AtmosphereVolume['groups'][number][]
  readonly position3D: Vector3D
  readonly inverse?: Matrix4
}

function influence(volume: AtmosphereOverride, eye3D: Vector3D) {
  const { inverse, shape, size3D: size, fade, weight } = volume
  const local = inverse ? transform(inverse, eye3D) : subtract3D(eye3D, volume.position3D)
  if (size.x <= 0 || (shape === 'box' && (size.y <= 0 || size.z <= 0))) return 0
  const metres = (axis: number) =>
    inverse ? 1 / length3D({ x: inverse[axis]!, y: inverse[axis + 4]!, z: inverse[axis + 8]! }) : 1
  const depth =
    shape === 'sphere'
      ? (size.x - length3D(local)) * metres(0)
      : Math.min(
          (size.x - Math.abs(local.x)) * metres(0),
          (size.y - Math.abs(local.y)) * metres(1),
          (size.z - Math.abs(local.z)) * metres(2),
        )
  if (depth < 0) return 0
  return clamp(weight) * (fade === 0 ? 1 : smoothStep(clamp(depth / fade)))
}

/**
 * Blend selected groups in ascending priority and id order without changing the inputs.
 * @param base - Starting atmosphere for this view.
 * @param overrides - Resolved volumes in any order.
 * @param eye3D - Camera position in world metres.
 */
export function resolveAtmosphere(
  base: Atmosphere,
  overrides: readonly AtmosphereOverride[],
  eye3D: Vector3D,
): Atmosphere {
  let air = base
  for (const volume of overrides.toSorted(
    (a, b) => a.priority - b.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )) {
    const share = influence(volume, eye3D)
    if (!share) continue
    const mixed = blendAtmosphere(air, volume.atmosphere, share)
    if (air === base) air = { ...base }
    for (const group of volume.groups) {
      if (mixed[group] === undefined) delete air[group]
      else Object.assign(air, { [group]: mixed[group] })
    }
  }
  return air
}
