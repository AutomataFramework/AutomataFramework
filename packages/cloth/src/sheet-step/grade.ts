import { clamp, lerp, smoothStep } from '@automataframework/core'
import type { ClothSheet } from '../components/sheet.ts'

export function rowResponse(sheet: ClothSheet, row: number, rows: number) {
  const grade = smoothStep(row / (rows - 1))
  const damping = clamp(sheet.damping)
  return {
    stiffness: lerp(1, clamp(sheet.stiffness), grade),
    damping: lerp(Math.min(1, 3 * damping), damping, grade),
  }
}
