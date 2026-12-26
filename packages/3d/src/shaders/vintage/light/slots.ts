import type { Node } from 'three/webgpu'
import { matrixAt, type Rows } from '../../shared/records.ts'

export const atmosphereSlots = (draw: Rows) => ({
  get ditherFade() {
    return draw(9).z
  },
  get lowSun() {
    return draw(9).w
  },
  get eye() {
    return draw(18).xyz
  },
  get lightKnee() {
    return draw(18).w
  },
  get fog() {
    return draw(19)
  },
})

type Index = Node<'int'>
export const vintageLightSlots = (lights: Rows) => ({
  get sunProjection() {
    return matrixAt(lights, 96)
  },
  get sunDirectionStrength() {
    return lights(100)
  },
  get sunTintAmbient() {
    return lights(101)
  },
  get hasEnvironment() {
    return lights(103).z
  },
  pointLight(index: Index) {
    const start = index.mul(3).toVar()
    return {
      get positionRadius() {
        return lights(start)
      },
      get colourStrength() {
        return lights(start.add(1))
      },
      get cone() {
        return lights(start.add(2))
      },
    }
  },
  contact(index: Index) {
    const start = index.mul(2).add(102)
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
