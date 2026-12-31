import type { TextureSource } from '../../index.ts'

/** Specifies a modern surface's physical properties. */
export type PhysicalMaterial = {
  directOnly?: boolean
  calibration?: boolean
  albedo: number[]
  roughness: number
  metallic: number
  opacity?: number
  normalStrength: number
  emissive: number
  baked?: TextureSource
  texture?: TextureSource
}
