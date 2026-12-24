// The shared functions of the renderer in plain TypeScript, written from the WGSL and the GLSL of `look/shaders.ts` in
// the 3D package. A test compares each TSL function with them.
type Colour = readonly [number, number, number]
const zip = (values: readonly number[], change: (value: number, channel: number) => number) =>
  values.map(change) as unknown as Colour
const luminance = (colour: Colour) => 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
/** Columns, as a shader gives them. */
const matrix = (columns: readonly Colour[], [x, y, z]: Colour) =>
  zip([0, 1, 2], (row) => columns[0]![row]! * x + columns[1]![row]! * y + columns[2]![row]! * z)

export function toneReference(film: readonly number[], light: readonly number[], u: number, v: number): Colour {
  const [exposure, brilliance, contrast, highlights, shadows, whites, blacks, temperature] = film as Colour & number[]
  const [tint, vibrance, saturation, lift, gamma, gain, vignette, grain, curve, time] = film.slice(8) as Colour &
    number[]
  let colour = zip(light, (value) => Math.max(0, value * exposure!))
  const warm = [1 + 0.36 * temperature!, 1 - 0.28 * tint!, 1 - 0.36 * temperature!]
  colour = zip(colour, (value, channel) => value * warm[channel]!)
  const bright = luminance(colour)
  const middle = bright / (bright + 0.18)
  const detail = brilliance! * (0.68 - middle) * 1.8
  const stops = detail + mix(shadows!, highlights!, middle) + whites! * middle ** 2 + blacks! * (1 - middle) ** 2
  colour = zip(colour, (value) => Math.max(0, value * 2 ** stops + lift!) ** gamma! * gain!)
  if (curve! > 0.5) {
    const inset = matrix(
      [
        [0.842, 0.042, 0.042],
        [0.078, 0.879, 0.078],
        [0.079, 0.079, 0.88],
      ],
      colour,
    )
    const steps = zip(inset, (value) => clamp((Math.log2(Math.max(value, 0.00002)) + 12.47) / 16.5))
    const curved = zip(
      steps,
      (t) => 15.5 * t ** 6 - 40.14 * t ** 5 + 31.96 * t ** 4 - 6.868 * t ** 3 + 0.4298 * t ** 2 + 0.1191 * t - 0.00232,
    )
    colour = matrix(
      [
        [1.197, -0.052, -0.052],
        [-0.098, 1.151, -0.098],
        [-0.099, -0.099, 1.15],
      ],
      curved,
    )
  } else if (curve! >= 0)
    colour = zip(colour, (x) => Math.sqrt(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))))
  colour = zip(colour, (value) => (value - 0.5) * (1 + contrast!) + 0.5)
  const grey = luminance(colour)
  const chroma = Math.max(...colour) - Math.min(...colour)
  const strength = (1 + saturation!) * (1 + vibrance! * (1 - Math.min(1, chroma)))
  const hash = Math.sin(u * 1931.7 + v * 537.8 + time!) * 32768
  const noise = hash - Math.floor(hash) - 0.5
  const edge = (u - 0.5) ** 2 + (v - 0.5) ** 2
  return zip(colour, (value) =>
    clamp(mix(grey, value, strength) * (1 - vignette! * edge * 1.8) + noise * grain! * 0.12),
  )
}

export type Picture = { width: number; height: number; bytes: Uint8Array<ArrayBuffer> }
/** The middle of a pixel, sharpened by its four neighbours. */
export function sharpenReference({ width, height, bytes }: Picture, strength: number, x: number, y: number): Colour {
  const at = (across: number, down: number) => {
    const column = Math.min(width - 1, Math.max(0, x + across))
    const row = Math.min(height - 1, Math.max(0, y + down))
    return [...bytes.subarray((row * width + column) * 4, (row * width + column) * 4 + 3)].map((value) => value / 255)
  }
  const centre = at(0, 0)
  const beside = [at(-1, 0), at(1, 0), at(0, -1), at(0, 1)]
  return zip(centre, (value, channel) => {
    const around = beside.map((colour) => colour[channel]!)
    const least = Math.min(value, ...around)
    const most = Math.max(value, ...around)
    const weight = -0.18 * strength * Math.sqrt(least / Math.max(most, 0.0001))
    return Math.max(0, (value + weight * around.reduce((sum, next) => sum + next, 0)) / (1 + 4 * weight))
  })
}

const film = (changes: Record<number, number>) => {
  const rows = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0.24, 0]
  for (const [index, value] of Object.entries(changes)) rows[Number(index)] = value
  return rows
}
/** The neutral grade, each control at both ends, a few together, and the three curves. */
export const films = [
  film({}),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((index) => [
    film({ [index]: index ? 1 : 3 }),
    film({ [index]: index ? -1 : 0.2 }),
  ]),
  film({ 11: 0.1, 12: 0.5, 13: 1.4, 14: 1 }),
  film({ 1: 0.38, 2: 0.36, 3: -0.2, 4: -0.28, 7: 0.32, 8: 0.06, 9: 0.36, 14: 0.4 }),
].flatMap((rows) => [rows, rows.with(16, 1), rows.with(16, -1)])
const lights = [0, 0.004, 0.18, 0.7, 6]
export const toneCases = films.flatMap((rows, index) =>
  lights.flatMap((red) =>
    lights.map((green, place) =>
      rows.concat(red, green, lights[(place + index) % lights.length]!, 0, place / 4, (index % 7) / 6, 0, 0),
    ),
  ),
)
export const picture: Picture = {
  width: 16,
  height: 9,
  bytes: Uint8Array.from({ length: 16 * 9 * 4 }, (_, index) =>
    index % 4 === 3 ? 255 : (index * index * 31 + index * 7) % 256,
  ),
}
