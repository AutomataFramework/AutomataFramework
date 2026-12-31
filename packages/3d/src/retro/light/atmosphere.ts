import type { Vector3D } from '@automataframework/core'
import type { Atmosphere } from '../../scene.ts'
export function air3D({ fog, knee = 0.3 }: Atmosphere, { x, y, z }: Vector3D) {
  return [x, y, z, knee, ...fog.colour, fog.density]
}
export function emission3D(glow: number, atmosphere: Atmosphere) {
  return glow * atmosphere.gains.emission
}
