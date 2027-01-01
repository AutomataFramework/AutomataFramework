import { referenceEV } from '../../camera-physical/exposure.ts'
import { clamp, length3D, subtract3D, type Vector3D } from '@automataframework/core'
/** Defines a region with its own exposure settings. */
export type ExposureArea = { centre: Vector3D; radius: number; lux: number }
/**
 * Converts illuminance to an exposure value at ISO 100.
 * @param lux - Incident light in lux.
 */
export const ev100 = (lux: number) => Math.log2(Math.max(0.01, lux) / 2.5)
/** Sets the reference exposure at one hundred thousand lux. */
export { referenceEV }
export function areaExposure3D(eye: Vector3D, sun: number, areas: ExposureArea[] = []) {
  let lux = sun
  for (const { centre, radius, lux: local } of areas) {
    const range = length3D(subtract3D(eye, centre))
    if (range < radius) lux += (local - lux) * (1 - range / radius)
  }
  return 2 ** clamp(referenceEV - ev100(lux), -4, 4)
}
