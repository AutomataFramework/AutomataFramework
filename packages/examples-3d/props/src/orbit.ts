import { angleOf, clamp, cosine } from '@automataframework/core'
import { turntableShot, type TurntableCamera } from '@automataframework/3d/scene'
import { degreesPerRadian } from '../../shared/src/turntable.ts'

export const azimuth = angleOf(1, 2)
export const elevation = angleOf(1, Math.sqrt(5))
export const framing = {
  target3D: { x: 4.45, y: 0.5, z: 3.82 },
  distance: 3.45,
  pitchLow: -0.47 * degreesPerRadian,
  pitchHigh: 0.32 * degreesPerRadian,
}

export function crateShot(camera: TurntableCamera, level: number) {
  // Lift over the lamps, figure and shop roof when circling behind the crate.
  const clearance = 1 - cosine(camera.yaw / degreesPerRadian)
  const rise = clamp(3.8 * clearance, elevation - camera.pitch / degreesPerRadian, 0.95)
  const view = { yaw: camera.yaw - azimuth * degreesPerRadian, pitch: -rise * degreesPerRadian }
  return turntableShot(view, { ...framing, distance: [framing.distance, 8.5, 15][level]! })
}
