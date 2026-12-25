import type { Vector3D } from '@automataframework/core'
import type { Atmosphere3D } from '../../scene.ts'
export function air3D({ fog, knee = 0.3 }: Atmosphere3D, { x, y, z }: Vector3D) {
  return [x, y, z, knee, ...fog.colour, fog.density]
}
export function emission3D(glow: number, atmosphere: Atmosphere3D) {
  return glow * atmosphere.gains.emission
}
