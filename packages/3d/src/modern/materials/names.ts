import type { TextureSource } from '../../index.ts'

/** Specifies a modern surface's physical properties. */
export type Material = {
  directOnly?: boolean
  calibration?: boolean
  albedo: number[]
  roughness: number
  metallic: number
  normalStrength: number
  emissive: number
  baked?: TextureSource
  texture?: TextureSource
  repeat?: [acrossPerMetre: number, alongPerMetre: number, referenceRoughness: number]
  normal?: TextureSource
}
