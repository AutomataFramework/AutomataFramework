import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { screenOffset } from '../../shaders/screen/layout.ts'
import { gradeData as gradeData3D, type GradeSettings } from '@automataframework/core'
import type { Atmosphere } from '../../appearance/types.ts'
// Row three is the unit view direction, orthogonal to the centred image axes.
export function gridOffset3D(matrix: Float32Array, width: number, height: number) {
  const shift = (row: number) => [0, 4, 8].reduce((sum, i) => sum + matrix[i + row]! * matrix[i + 3]!, 0)
  return [Math.round((shift(0) * width) / 2), Math.round((-shift(1) * height) / 2)]
}
export function screenData3D(
  settings: { grade?: GradeSettings; atmosphere: Atmosphere; bloom: boolean; lessMotion?: boolean },
  time: number,
  output: number[],
  stage = false,
  exposure = 1,
) {
  const { atmosphere, bloom, lessMotion } = settings
  // An orthographic stage has its own clear colour. A sky behind it would brighten blended cards.
  const { top: zenith, horizon } = stage ? { top: [0, 0, 0], horizon: [0, 0, 0] } : atmosphere.sky
  const data = new Float32Array(20 * floatsPerRow)
  gradeData3D(
    settings.grade ?? { sharpness: 0 },
    { lessMotion: !!lessMotion, time, exposure: Math.min(1, exposure) },
    data.subarray(screenOffset.film),
  )
  // With no tone mapping, lift midtones through inverse gamma to keep highlights in range.
  if (exposure > 1) data[screenOffset.film + 12]! /= exposure
  data[screenOffset.toneMap] = -1
  data.set([0, 0, +bloom, 0])
  data.set(
    [...zenith, (atmosphere.lowSun ?? 0) > 0 ? -1 : Number(atmosphere.rain > 0), ...horizon, lessMotion ? 0 : time],
    screenOffset.skyWeather,
  )
  data.set(output, screenOffset.outputSize)
  return data
}
