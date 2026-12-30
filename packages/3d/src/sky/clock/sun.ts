import { clamp, cosine, sine, type Vector3D } from '@automataframework/core'
import type { AtmosphereFields } from '../../atmospheres/files.ts'

const degree = Math.PI / 180

/**
 * Finds the sun in a right-handed world with +Y up. At zero rotation north is +Z
 * and east is -X. Positive north angles rotate +Z toward +X about +Y.
 * @param time - Local solar hours, repeating every 24 hours with noon at 12.
 * @param clock - Latitude in degrees north, day of year (1 to 365) and north rotation in degrees.
 * @returns A unit vector pointing toward the sun, below the horizon at night.
 */
export function sunDirection3D(time: number, clock: NonNullable<AtmosphereFields['clock']>): Vector3D {
  const latitude = clamp(clock.latitude, -90, 90) * degree
  const rotation = (clock.north % 360) * degree
  const hour = ((((time % 24) + 24) % 24) - 12) * 15 * degree
  // Approximate the annual tilt with its northern maximum on day 172.
  const day = ((clock.day % 365) + 365) % 365
  const declination = 23.44 * degree * cosine(((day - 172) * 2 * Math.PI) / 365)
  const west = cosine(declination) * sine(hour)
  const meridian = cosine(declination) * cosine(hour)
  const north = sine(declination) * cosine(latitude) - meridian * sine(latitude)
  return {
    x: west * cosine(rotation) + north * sine(rotation),
    y: sine(declination) * sine(latitude) + meridian * cosine(latitude),
    z: north * cosine(rotation) - west * sine(rotation),
  }
}
