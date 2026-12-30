// Positive radial speed means the source recedes. Limit the denominator before a supersonic approach.
export function doppler(rate: number, radialSpeed: number) {
  const speedOfSound = 343
  return Math.min(2, Math.max(0.5, (rate * speedOfSound) / Math.max(1, speedOfSound + radialSpeed)))
}
