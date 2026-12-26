import type { Rows } from '../../shared/records.ts'

export const modernSceneSlots = (draw: Rows) => ({
  get albedo() {
    return draw(4).rgb
  },
  get metallic() {
    return draw(4).w
  },
  get roughness() {
    return draw(5).x
  },
  get normalStrength() {
    return draw(5).y
  },
  get emission() {
    return draw(5).z
  },
  get lightingMode() {
    return draw(5).w
  },
  get repeatWidth() {
    return draw(6).y
  },
  get repeat() {
    return draw(6).yz
  },
  get roughnessOffset() {
    return draw(6).w
  },
  get creaseMinimum() {
    return draw(7).xy
  },
  get decalCutout() {
    return draw(7).w
  },
  get creaseMaximum() {
    return draw(8).xy
  },
  get hasLightmapRegion() {
    return draw(8).w
  },
  get opacity() {
    return draw(9).w
  },
})
