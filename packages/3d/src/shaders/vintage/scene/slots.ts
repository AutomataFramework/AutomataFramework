import type { Rows } from '../../shared/records.ts'

export const rainEyeTime = (draw: Rows) => draw(4)
export const vintageSceneSlots = (draw: Rows) => ({
  get colour() {
    return draw(4).rgb
  },
  get opacity() {
    return draw(4).a
  },
  get hasPicture() {
    return draw(5).w
  },
  get finish() {
    return draw(5)
  },
  get daylight() {
    return draw(6).rgb
  },
  get rain() {
    return draw(6).w
  },
  get regionCentre() {
    return draw(7).xy
  },
  get regionScale() {
    return draw(7).zw
  },
  get glowRegion() {
    return draw(7)
  },
  get skyTop() {
    return draw(8).rgb
  },
})
