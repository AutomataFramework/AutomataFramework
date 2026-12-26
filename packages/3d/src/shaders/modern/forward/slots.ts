import { creaseMinimum, creaseMaximum } from './layout.ts'
import { drawView } from '../frame/layout.ts'
import { materialRows } from '../lighting/layout.ts'
import type { Rows } from '../../shared/records.ts'

export const modernSceneSlots = (draw: Rows) => ({
  get albedo() {
    return draw(materialRows.albedo.index).rgb
  },
  get metallic() {
    return draw(materialRows.albedo.index).w
  },
  get roughness() {
    return draw(materialRows.finish.index).x
  },
  get normalStrength() {
    return draw(materialRows.finish.index).y
  },
  get emission() {
    return draw(materialRows.finish.index).z
  },
  get lightingMode() {
    return draw(materialRows.finish.index).w
  },
  get repeatWidth() {
    return draw(materialRows.texture.index).y
  },
  get repeat() {
    return draw(materialRows.texture.index).yz
  },
  get roughnessOffset() {
    return draw(materialRows.texture.index).w
  },
  get creaseMinimum() {
    return draw(creaseMinimum.index).xy
  },
  get decalCutout() {
    return draw(creaseMinimum.index).w
  },
  get creaseMaximum() {
    return draw(creaseMaximum.index).xy
  },
  get hasLightmapRegion() {
    return draw(creaseMaximum.index).w
  },
  get opacity() {
    return draw(drawView.index).w
  },
})
