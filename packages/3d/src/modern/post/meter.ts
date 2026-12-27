import { clamp, length3D, subtract3D, type Vector3D } from '@automataframework/core'
export type ExposureArea = { centre: Vector3D; radius: number; lux: number }
export const ev100 = (lux: number) => Math.log2(Math.max(0.01, lux) / 2.5)
export const referenceEV = ev100(100000)
export function areaExposure3D(eye: Vector3D, sun: number, areas: ExposureArea[] = []) {
  let lux = sun
  for (const { centre, radius, lux: local } of areas) {
    const range = length3D(subtract3D(eye, centre))
    if (range < radius) lux += (local - lux) * (1 - range / radius)
  }
  return 2 ** clamp(referenceEV - ev100(lux), -4, 4)
}
