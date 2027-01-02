import { figureRows, floatsPerRow } from '../../shared/layout.ts'
import type { Rows } from '../../shared/records.ts'

const firstLobe = figureRows.probeLobes.index
const probeAxes = { x: firstLobe, y: firstLobe + 2, z: firstLobe + 4 } as const
export const probeStart = probeAxes.x * floatsPerRow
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
    return draw(figureRows.surface.index).x
  },
  get glow() {
    return draw(figureRows.surface.index).y
  },
  get cutout() {
    return draw(figureRows.surface.index).z
  },
  get bark() {
    return draw(figureRows.light.index).y
  },
  get daylight() {
    return draw(figureRows.lighting.index).rgb
  },
})
