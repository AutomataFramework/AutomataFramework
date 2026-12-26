import { contactRows } from '../../shared/layout.ts'
import { vintageLightRows, atmosphereRows, vintagePointRows, coneRow } from './layout.ts'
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
export const vintageLightSlots = (lights: Rows) => ({
  get sunProjection() {
    return matrixAt(lights, vintageLightRows.sunProjection.index)
  },
  get sunDirectionStrength() {
    return lights(vintageLightRows.sunDirectionStrength.index)
  },
  get sunTintAmbient() {
    return lights(vintageLightRows.sunTintAmbient.index)
  },
  get hasEnvironment() {
    return lights(vintageLightRows.firstStrength.index).z
  },
  pointLight(index: Index) {
    const start = index.mul(vintagePointRows).toVar()
    return {
      get positionRadius() {
        return lights(start)
      },
      get colourStrength() {
        return lights(start.add(1))
      },
      get cone() {
        return lights(start.add(coneRow))
      },
    }
  },
  contact(index: Index) {
    const start = index.mul(contactRows).add(vintageLightRows.contacts.index)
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
