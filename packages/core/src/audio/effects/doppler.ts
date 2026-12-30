import { clamp } from '../../numbers/numbers.ts'

// Positive radial speed means the source recedes. Limit the denominator before a supersonic approach.
export function doppler(rate: number, radialSpeed: number) {
  const speedOfSound = 343
  const base = Number.isFinite(rate) && rate > 0 ? rate : 1
  const speed = Number.isFinite(radialSpeed) ? radialSpeed : 0
  return clamp((base * speedOfSound) / Math.max(1, speedOfSound + speed), 0.5, 2)
}
