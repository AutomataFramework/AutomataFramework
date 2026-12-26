import type { Rows } from '../../shared/records.ts'

const probeAxes = { x: 11, y: 13, z: 15 } as const
export type ProbeAxis = keyof typeof probeAxes
export const probeLobes = (draw: Rows, axis: ProbeAxis) => ({
  get positive() {
    return draw(probeAxes[axis]).rgb
  },
  get negative() {
    return draw(probeAxes[axis] + 1).rgb
  },
})

export const figureSlots = (draw: Rows) => ({
  get sunWeight() {
    return draw(7).x
  },
  get glow() {
    return draw(7).y
  },
  get cutout() {
    return draw(7).z
  },
  get bark() {
    return draw(9).y
  },
  get daylight() {
    return draw(10).rgb
  },
})
