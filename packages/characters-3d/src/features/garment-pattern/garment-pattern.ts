import type { Garment3D } from '../outfit-schema/schema.ts'

export function garmentColour3D({ fabric, pattern }: Garment3D, u: number, v: number, trim: readonly string[] = []) {
  if (
    (u < 0.034 && trim.includes('u0')) ||
    (u > 0.966 && trim.includes('u1')) ||
    (v < 0.034 && trim.includes('v0')) ||
    (v > 0.966 && trim.includes('v1'))
  )
    return fabric.trim
  if (v < 0.035 || v > 0.965) return fabric.lining
  if (pattern === 'stripe' && (v * 5) % 1 < 0.14) return fabric.trim
  if (pattern === 'sash' && Math.abs(u - 0.24 - v * 0.58) < 0.065) return fabric.trim
  return fabric.shell
}
