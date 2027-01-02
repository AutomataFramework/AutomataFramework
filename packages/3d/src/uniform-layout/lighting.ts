import { uniformRow } from './shared.ts'

export const rectangleRows = {
  position: uniformRow(0),
  across: uniformRow(1),
  up: uniformRow(2),
  emission: uniformRow(3),
  stride: 4,
  capacity: 8,
} as const

export { materialRows, materialOffset } from './surface.ts'

export const lightingMode = { baked: 0, dynamic: 1, calibration: 2, probes: 3, directOnly: 4 } as const
