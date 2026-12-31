import { uniformRow } from '../../shared/layout.ts'

export const probeRows = {
  constant: uniformRow(11),
  linearY: uniformRow(12),
  linearZ: uniformRow(13),
  linearX: uniformRow(14),
  crossXY: uniformRow(15),
  crossYZ: uniformRow(16),
  polar: uniformRow(18),
  crossXZ: uniformRow(19),
  equator: uniformRow(7),
} as const
export const splatOffset = { sky: probeRows.constant.w, transmission: probeRows.linearY.w } as const
export const quadraticOffsets = [
  probeRows.crossXY.x,
  probeRows.crossYZ.x,
  probeRows.polar.x,
  probeRows.crossXZ.x,
  probeRows.equator.x,
] as const
export const probeOffsets = [
  probeRows.constant.x,
  probeRows.linearY.x,
  probeRows.linearZ.x,
  probeRows.linearX.x,
  ...quadraticOffsets,
] as const
