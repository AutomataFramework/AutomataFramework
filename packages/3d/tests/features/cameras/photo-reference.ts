import { clamp } from '@automataframework/core'

// Independent tables and fractional stops from the headless camera in #398.
type Row = readonly [number, number, number, number]
const grey: Row = [0.2126, 0.7152, 0.0722, 0]
export const tables = {
  none: [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
  ],
  mono: [grey, grey, grey],
  sepia: [
    [0.393, 0.769, 0.189, 0],
    [0.349, 0.686, 0.168, 0],
    [0.272, 0.534, 0.131, 0],
  ],
  warm: [
    [1.1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 0.9, 0],
  ],
  cool: [
    [0.9, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1.1, 0],
  ],
  vivid: [
    [1.2, -0.15, -0.05, 0],
    [-0.05, 1.1, -0.05, 0],
    [-0.05, -0.15, 1.2, 0],
  ],
} as const
export const filters = Object.keys(tables) as (keyof typeof tables)[]
export function applyPhotoFilter3D([red, green, blue, lit]: Row, filter: keyof typeof tables, exposure = 0) {
  const stops = clamp(exposure, -2, 2)
  const whole = Math.floor(stops)
  let scale = [0.25, 0.5, 1, 2, 4][whole + 2]!
  let fraction = stops - whole
  for (let factor = Math.sqrt(2); fraction > 0 && factor > 1; factor = Math.sqrt(factor)) {
    fraction *= 2
    if (fraction >= 1) {
      scale *= factor
      fraction -= 1
    }
  }
  const channel = ([r, g, b, bias]: Row) =>
    clamp(r * clamp(red * scale) + g * clamp(green * scale) + b * clamp(blue * scale) + bias)
  return [...tables[filter].map(channel), clamp(lit * scale)]
}
