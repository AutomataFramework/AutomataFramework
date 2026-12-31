export const rays = [
  [0, 0],
  [1e-7, 0],
  [0.5, 0],
  [-0.5, 0],
  [0, 1],
  [1, 0],
] as const
export function reference(rayY: number, height: number) {
  const slope = 0.6 * rayY
  const distance = 4
  const density = 0.2 * Math.exp(-0.6 * (2 - height))
  const path = slope === 0 ? distance : -Math.expm1(-slope * distance) / slope
  const fraction = Math.abs(rayY)
  return [Math.exp(-density * path), 161 ** fraction - 1, fraction] as const
}
