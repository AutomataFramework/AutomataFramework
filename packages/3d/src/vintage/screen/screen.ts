import { floatsPerRow } from '../../shaders/shared/layout.ts'
import { screenOffset } from '../../shaders/vintage/screen/layout.ts'
import { gradeData3D } from '../../scene.ts'
import type { VintageSettings3D } from '../settings/settings.ts'
// Project the lens shift onto the native grid. Row three is the unit view
// direction, orthogonal to the centred image axes.
export function gridOffset3D(matrix: Float32Array, width: number, height: number) {
  const shift = (row: number) => [0, 4, 8].reduce((sum, i) => sum + matrix[i + row]! * matrix[i + 3]!, 0)
  return [Math.round((shift(0) * width) / 2), Math.round((-shift(1) * height) / 2)]
}
export function screenData3D(settings: VintageSettings3D, time: number, offset: number[], stage = false) {
  const { atmosphere, edges, bloom, hybridScreen, lessMotion } = settings
  // An orthographic stage has its own clear colour. A sky behind it would brighten blended cards.
  const { top: zenith, horizon } = stage ? { top: [0, 0, 0], horizon: [0, 0, 0] } : atmosphere.sky
  const data = new Float32Array(20 * floatsPerRow)
  gradeData3D(settings.grade ?? { sharpness: 0 }, { lessMotion: !!lessMotion, time }, data.subarray(screenOffset.film))
  data[screenOffset.toneMap] = -1
  data.set([0, +edges, +bloom, 0])
  data.set(
    [...zenith, (atmosphere.lowSun ?? 0) > 0 ? -1 : Number(atmosphere.rain > 0), ...horizon, lessMotion ? 0 : time],
    screenOffset.skyWeather,
  )
  return (width: number, height: number, native: boolean) => {
    data[screenOffset.hybrid] = Number(!native && hybridScreen)
    data[screenOffset.bloomMode] = native ? -1 : +bloom
    data.set([width, height, ...offset], screenOffset.outputSize)
    return data
  }
}
