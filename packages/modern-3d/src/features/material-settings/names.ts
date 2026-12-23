import type { TextureSource3D } from '@automataframework/3d'

export type Material3D = {
  directOnly?: boolean
  calibration?: boolean
  albedo: number[]
  roughness: number
  metallic: number
  normalStrength: number
  emissive: number
  baked?: TextureSource3D
  texture?: TextureSource3D
  repeat?: [acrossPerMetre: number, alongPerMetre: number, referenceRoughness: number]
  normal?: TextureSource3D
}
