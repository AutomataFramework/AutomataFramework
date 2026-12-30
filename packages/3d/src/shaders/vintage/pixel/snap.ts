import { vec4 } from 'three/tsl'
import type { ShaderContext } from '@automataframework/core/render'
import type { Row } from '../../shared/records.ts'

export const pixelInput = { name: 'pixelGrid', type: 'vec4', feature: 'PIXEL_GRID' } as const

export function snap(position: Row, { choice, input }: ShaderContext) {
  if (!choice.features.includes(pixelInput.feature)) return position
  const grid = input(pixelInput.name) as Row
  const half = grid.xy.mul(0.5)
  const cell = position.xy.div(position.w).add(1).mul(half).round()
  const rounded = cell.div(half).sub(1).mul(position.w)
  const enabled = grid.z.greaterThan(0).and(position.w.greaterThan(0))
  return vec4(enabled.select(rounded, position.xy), position.zw)
}
