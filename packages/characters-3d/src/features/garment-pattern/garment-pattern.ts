import type { Appearance3D } from '../appearance-schema/schema.ts'

export function garmentColour3D({ fabric, pattern, closure }: Appearance3D['garment'], u: number, v: number) {
  if (v >= 0.94) return fabric.shoes
  if (v >= 0.86) return fabric.legs
  if (v >= 0.77) return fabric.lining
  if (v > 0.72 || Math.abs(u - 0.5) < (closure === 'zip' ? 0.005 : 0.016)) return fabric.trim
  if (pattern === 'stripe' && (v * 10) % 1 < 0.22) return fabric.trim
  if (pattern === 'sash' && Math.abs(u - 0.35 - v * 0.42) < 0.035) return fabric.trim
  return fabric.shell
}
