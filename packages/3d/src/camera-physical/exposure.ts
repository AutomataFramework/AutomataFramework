import type { PhysicalCamera } from './schema.ts'

/** Sets the reference exposure at one hundred thousand lux. */
export const referenceEV = Math.log2(100000 / 2.5)

/**
 * Compute the exposure value at ISO 100.
 * @param camera - Physical lens and sensor settings.
 */
export function physicalEV100({ aperture, shutter, sensitivity }: PhysicalCamera): number {
  return Math.log2((((aperture * aperture) / shutter) * 100) / sensitivity)
}
