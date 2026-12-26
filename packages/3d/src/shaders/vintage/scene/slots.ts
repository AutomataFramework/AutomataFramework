import { sceneRows } from './layout.ts'
import type { Rows } from '../../shared/records.ts'

export const rainEyeTime = (draw: Rows) => draw(sceneRows.colour.index)
export const vintageSceneSlots = (draw: Rows) => ({
  get colour() {
    return draw(sceneRows.colour.index).rgb
  },
  get opacity() {
    return draw(sceneRows.colour.index).a
  },
  get hasPicture() {
    return draw(sceneRows.finish.index).w
  },
  get finish() {
    return draw(sceneRows.finish.index)
  },
  get daylight() {
    return draw(sceneRows.daylight.index).rgb
  },
  get rain() {
    return draw(sceneRows.daylight.index).w
  },
  get regionCentre() {
    return draw(sceneRows.glowRegion.index).xy
  },
  get regionScale() {
    return draw(sceneRows.glowRegion.index).zw
  },
  get glowRegion() {
    return draw(sceneRows.glowRegion.index)
  },
  get skyTop() {
    return draw(sceneRows.skyTop.index).rgb
  },
})
