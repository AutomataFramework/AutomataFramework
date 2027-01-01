import { physicalSun } from '../materials/light.ts'
import type { Vector3D } from '@automataframework/core'
export type Sun = {
  direction: Vector3D
  shadowRadius?: number | undefined
  kelvin?: number | undefined
  colour?: string
  linearColour?: readonly [number, number, number] | undefined
  lux: number
  ambient?: number | undefined
}
export function sunlight3D(sun: Sun = { direction: { x: -0.5, y: 0.8, z: 0.6 }, kelvin: 6500, lux: 100000 }) {
  return physicalSun({ ...sun, type: 'sun', id: 'sun', direction3D: sun.direction, colour: sun.colour ?? '#ffffff' })
}
// Broaden the solar aureole with the reflection cone, preserving its integrated power.
export function sky3D(sun: ReturnType<typeof sunlight3D>, x: number, y: number, z: number, roughness: number) {
  const spread = roughness ** 4
  const height = y / (1 + 4 * spread)
  const horizon = Math.exp(-Math.abs(height) * 5) / (1 + 2 * spread)
  const above = 0.5 + 0.5 * Math.tanh(height / (0.04 + roughness * roughness))
  const width = 0.003 + spread
  const glow = (0.008 / width) * Math.exp((x * sun.x + y * sun.y + z * sun.z - 1) / width) * sun.power
  const zenith = sun.power < 0.1 ? [0.19, 0.38, 0.76] : [0.34, 0.4, 0.5]
  return [0.08, 0.065, 0.052].map(
    (ground, i) => (ground + above * (zenith[i]! - ground) + horizon * 0.42) * sun.ambient + glow * sun.colour[i]!,
  )
}
