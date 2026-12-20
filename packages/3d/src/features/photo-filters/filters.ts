import { clamp } from '@automataframework/core'

type Row = readonly [number, number, number, number]
function table(red: Row, green: Row, blue: Row) {
  return Object.freeze([Object.freeze(red), Object.freeze(green), Object.freeze(blue)] as const)
}
const grey: Row = [0.2126, 0.7152, 0.0722, 0]
const tables = Object.freeze({
  none: table([1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]),
  mono: table(grey, grey, grey),
  sepia: table([0.393, 0.769, 0.189, 0], [0.349, 0.686, 0.168, 0], [0.272, 0.534, 0.131, 0]),
  warm: table([1.1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0.9, 0]),
  cool: table([0.9, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1.1, 0]),
  vivid: table([1.2, -0.15, -0.05, 0], [-0.05, 1.1, -0.05, 0], [-0.05, -0.15, 1.2, 0]),
})
export const photoFilters3D = Object.freeze(Object.keys(tables))
export function photoFilter3D(name: string) {
  if (!photoFilters3D.includes(name)) throw new Error('Choose a filter from the photo filter list.')
  return tables[name as keyof typeof tables]
}

export function exposureScale3D(exposure: number) {
  const stops = clamp(exposure, -2, 2)
  const whole = Math.floor(stops)
  let scale = [0.25, 0.5, 1, 2, 4][whole + 2]!
  let fraction = stops - whole
  // Each binary digit contributes the next square root of two.
  for (let factor = Math.sqrt(2); fraction > 0 && factor > 1; factor = Math.sqrt(factor)) {
    fraction *= 2
    if (fraction >= 1) {
      scale *= factor
      fraction -= 1
    }
  }
  return scale
}

export function applyPhotoFilter3D([red, green, blue, lit]: Row, filter: string, exposure = 0): Row {
  const scale = exposureScale3D(exposure)
  const [first, second, third] = photoFilter3D(filter)
  const channel = ([redWeight, greenWeight, blueWeight, bias]: Row) =>
    clamp(redWeight * clamp(red * scale) + greenWeight * clamp(green * scale) + blueWeight * clamp(blue * scale) + bias)
  return [channel(first), channel(second), channel(third), clamp(lit * scale)]
}
