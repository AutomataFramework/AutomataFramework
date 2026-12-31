import { lampSlots } from '../../shared/lamps.ts'
import { contactRows } from '../../shared/layout.ts'
import { retroLightRows, atmosphereRows } from './layout.ts'
import type { Node } from 'three/webgpu'
import { matrixAt, type Rows } from '../../shared/records.ts'

export const atmosphereSlots = (draw: Rows) => ({
  get ditherFade() {
    return draw(atmosphereRows.fade.index).z
  },
  get lowSun() {
    return draw(atmosphereRows.fade.index).w
  },
  get eye() {
    return draw(atmosphereRows.eye.index).xyz
  },
  get lightKnee() {
    return draw(atmosphereRows.eye.index).w
  },
  get fog() {
    return draw(atmosphereRows.fog.index)
  },
})

type Index = Node<'int'>
export const retroLightSlots = (lights: Rows) => ({
  get sunProjection() {
    return matrixAt(lights, retroLightRows.sunProjection.index)
  },
  get sunDirectionStrength() {
    return lights(retroLightRows.sunDirectionStrength.index)
  },
  get sunTintAmbient() {
    return lights(retroLightRows.sunTintAmbient.index)
  },
  get hasEnvironment() {
    return lights(retroLightRows.firstStrength.index).z
  },
  pointLight: (index: Index) => lampSlots(lights, index),
  contact(index: Index) {
    const start = index.mul(contactRows).add(retroLightRows.contacts.index)
    return {
      get positionRadius() {
        return lights(start)
      },
      get strengthAspect() {
        return lights(start.add(1))
      },
    }
  },
})
