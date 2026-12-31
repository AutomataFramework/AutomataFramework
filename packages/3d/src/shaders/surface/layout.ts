import { uniformRow } from '../shared/layout.ts'

export const materialRows = {
  albedo: uniformRow(4),
  finish: uniformRow(5),
  texture: uniformRow(6),
  energy: uniformRow(10),
} as const
export const materialOffset = {
  albedo: materialRows.albedo.x,
  roughness: materialRows.finish.x,
  emission: materialRows.finish.z,
  repeat: materialRows.texture.y,
  energy: materialRows.energy.x,
} as const
