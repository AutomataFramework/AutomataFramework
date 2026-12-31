import type { ShaderParameter } from '@automataframework/core/render'
import type { Node } from 'three/webgpu'
import type { Rows } from './records.ts'

export const lightLimit: readonly ShaderParameter[] = [{ name: 'lights', type: 'u32', default: 4 }] as const
export const pointLimit = 240
export const retroPointLimit = 32
export const lampRows = 4
export const radialLimit = 32

// Uniform arrays and cluster storage use the same row reader.
export function lampSlots(rows: Rows, index: Node<'int'>, first = 0) {
  const start = index.mul(lampRows).add(first).toVar()
  return {
    get positionRange() {
      return rows(start)
    },
    get colourScale() {
      return rows(start.add(1))
    },
    get cone() {
      return rows(start.add(2))
    },
    get shadowSlot() {
      return rows(start.add(3)).x.sub(1)
    },
    get kind() {
      return rows(start.add(3)).y
    },
    get reserved() {
      return rows(start.add(3)).zw
    },
  }
}
