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
export { sky3D } from '../render-graph/sky/cube.ts'
