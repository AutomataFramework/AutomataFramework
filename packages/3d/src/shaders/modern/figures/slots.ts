import { matrixAt, type Rows } from '../../shared/records.ts'

export const previousModel = (draw: Rows) => matrixAt(draw, 28)
export const splatSky = (draw: Rows) => draw(11).w
export const splatTransmission = (draw: Rows) => draw(12).w
export const probeSlots = (draw: Rows) => ({
  get constant() {
    return draw(11).rgb
  },
  get linearY() {
    return draw(12).rgb
  },
  get linearZ() {
    return draw(13).rgb
  },
  get linearX() {
    return draw(14).rgb
  },
  get crossXY() {
    return draw(15).rgb
  },
  get crossYZ() {
    return draw(16).rgb
  },
  get polar() {
    return draw(18).rgb
  },
  get crossXZ() {
    return draw(19).rgb
  },
  get equator() {
    return draw(7).rgb
  },
})
