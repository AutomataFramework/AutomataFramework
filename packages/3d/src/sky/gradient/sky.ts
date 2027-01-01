import { filmOffset, filmLayout } from '../../shaders/shared/layout.ts'
import { brightness, clamp } from '@automataframework/core'
export { sky3D, sunlight3D, type Sun } from './cube.ts'

const gradeOffset = {
  exposure: 0,
  brilliance: 1,
  contrast: 2,
  highlights: 3,
  shadows: 4,
  temperature: 7,
  tint: 8,
  saturation: 10,
} as const

// HDR goes through the composite shader. Low clears straight to the display target.
export function skyClear3D(data: Float32Array, hdr: boolean): [number, number, number, number] {
  const fog = data[filmOffset.fogDensity]! > 0
  const exposure = data[gradeOffset.exposure]!,
    temperature = data[gradeOffset.temperature]!,
    tint = data[gradeOffset.tint]!,
    saturation = data[gradeOffset.saturation]!
  const red = fog ? data[filmLayout.fog.x]! : 0.44
  const green = fog ? data[filmLayout.fog.y]! : 0.65
  const blue = fog ? data[filmLayout.fog.z]! : 0.98
  if (hdr) return [red, green, blue, 1]
  if (!fog && exposure === 1 && !temperature && !tint && !saturation) return [0.84, 0.9, 0.95, 1]

  const r = red * exposure * (1 + 0.36 * temperature)
  const g = green * exposure * (1 - 0.28 * tint)
  const b = blue * exposure * (1 - 0.36 * temperature)
  const luminance = brightness(r, g, b)
  const mid = luminance / (luminance + 0.18)
  const gain =
    2 **
    (data[gradeOffset.brilliance]! * (0.68 - mid) * 1.8 +
      data[gradeOffset.shadows]! * (1 - mid) +
      data[gradeOffset.highlights]! * mid)
  function tone(value: number) {
    const x = value * gain
    const aces = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return (Math.pow(clamp(aces), 1 / 2.2) - 0.5) * (1 + data[gradeOffset.contrast]!) + 0.5
  }
  const redTone = tone(r),
    greenTone = tone(g),
    blueTone = tone(b)
  const grey = brightness(redTone, greenTone, blueTone)
  const saturate = (value: number) => clamp(value + (value - grey) * saturation)
  return [saturate(redTone), saturate(greenTone), saturate(blueTone), 1]
}
