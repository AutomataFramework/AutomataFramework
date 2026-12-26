import { probeRows } from './layout.ts'
import { figureRows } from '../../shared/layout.ts'
import { matrixAt, type Rows } from '../../shared/records.ts'

export const previousModel = (draw: Rows) => matrixAt(draw, figureRows.previousModel.index)
export const splatSky = (draw: Rows) => draw(probeRows.constant.index).w
export const splatTransmission = (draw: Rows) => draw(probeRows.linearY.index).w
export const probeSlots = (draw: Rows) => ({
  get constant() {
    return draw(probeRows.constant.index).rgb
  },
  get linearY() {
    return draw(probeRows.linearY.index).rgb
  },
  get linearZ() {
    return draw(probeRows.linearZ.index).rgb
  },
  get linearX() {
    return draw(probeRows.linearX.index).rgb
  },
  get crossXY() {
    return draw(probeRows.crossXY.index).rgb
  },
  get crossYZ() {
    return draw(probeRows.crossYZ.index).rgb
  },
  get polar() {
    return draw(probeRows.polar.index).rgb
  },
  get crossXZ() {
    return draw(probeRows.crossXZ.index).rgb
  },
  get equator() {
    return draw(probeRows.equator.index).rgb
  },
})
