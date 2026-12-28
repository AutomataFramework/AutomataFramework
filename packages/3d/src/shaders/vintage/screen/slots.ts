import { screenRows } from './layout.ts'
import type { Rows } from '../../shared/records.ts'

export const screenSlots = (settings: Rows, scaled = false) => ({
  get gridSize() {
    return scaled ? settings(screenRows.effects.index).xw : undefined
  },
  get edges() {
    return settings(screenRows.effects.index).y
  },
  get bloomMode() {
    return settings(screenRows.effects.index).z
  },
  get skyWeather() {
    return settings(screenRows.skyWeather.index)
  },
  get horizon() {
    return settings(screenRows.horizon.index).rgb
  },
  get outputSize() {
    return settings(screenRows.output.index).xy
  },
  get verticalOffset() {
    return settings(screenRows.output.index).w
  },
})
export type ScreenSettings = ReturnType<typeof screenSlots>
