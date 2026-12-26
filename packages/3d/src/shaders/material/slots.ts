import type { Rows } from '../shared/records.ts'

export const materialSlots = (draw: Rows) => ({
  get sunDirection() {
    return draw(0).xyz
  },
  get ambient() {
    return draw(0).w
  },
  get sunRadiance() {
    return draw(1).rgb
  },
  get albedo() {
    return draw(4).rgb
  },
  get metallic() {
    return draw(4).w
  },
  get baseOpacity() {
    return draw(4).a
  },
  get roughness() {
    return draw(5).x
  },
  get emission() {
    return draw(5).z
  },
  get opacity() {
    return draw(5).w
  },
  get repeat() {
    return draw(6).yz
  },
})
