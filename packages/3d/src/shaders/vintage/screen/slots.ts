import type { Rows } from '../../shared/records.ts'

export const screenSlots = (settings: Rows) => ({
  get edges() {
    return settings(0).y
  },
  get bloomMode() {
    return settings(0).z
  },
  get skyWeather() {
    return settings(1)
  },
  get horizon() {
    return settings(2).rgb
  },
  get outputSize() {
    return settings(3).xy
  },
  get verticalOffset() {
    return settings(3).w
  },
})
export type ScreenSettings = ReturnType<typeof screenSlots>
