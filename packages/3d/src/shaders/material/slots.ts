import { uniformRow } from '../shared/layout.ts'
import { materialRows } from '../modern/lighting/layout.ts'
import type { Rows } from '../shared/records.ts'

export const sunDirection = uniformRow(0)
export const sunRadiance = uniformRow(1)
export const materialLength = 20
export const materialOpacity = materialRows.finish.w

export const materialSlots = (draw: Rows) => ({
  get sunDirection() {
    return draw(sunDirection.index).xyz
  },
  get ambient() {
    return draw(sunDirection.index).w
  },
  get sunRadiance() {
    return draw(sunRadiance.index).rgb
  },
  get albedo() {
    return draw(materialRows.albedo.index).rgb
  },
  get metallic() {
    return draw(materialRows.albedo.index).w
  },
  get baseOpacity() {
    return draw(materialRows.albedo.index).a
  },
  get roughness() {
    return draw(materialRows.finish.index).x
  },
  get emission() {
    return draw(materialRows.finish.index).z
  },
  get opacity() {
    return draw(materialRows.finish.index).w
  },
  get repeat() {
    return draw(materialRows.texture.index).yz
  },
})
