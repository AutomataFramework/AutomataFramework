import { atmospherePresets3D, type Atmosphere3D } from '../../scene.ts'
import type { ClothBinding3D, SplatLod3D } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import type { ContactPool3D, FigureBatch3D, LightField3D, TextureSource3D } from '../../index.ts'

export function nativeGrid3D(width: number, height: number, lines = 360) {
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw RangeError('Invalid display size.')
  const scale = lines ? lines / Math.min(width, height) : 1
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export type { ClothBinding3D }
export type PointLight3D = {
  id?: string
  position3D: Vector3D
  radius: number
  colour: readonly [number, number, number]
  strength: number
  cone?: { direction3D: Vector3D; innerCos: number; outerCos: number }
  flicker?: { amplitude: number; rate: number; seed: number }
}
export type { ContactPool3D }
export type Sun3D = {
  sunKey: string
  direction3D: Vector3D
  colour: readonly [number, number, number]
  strength: number
  shadowRadius?: number
}
export type VintageSettings3D = {
  doors?: () => readonly { min3D: Vector3D; max3D: Vector3D }[]
  sectors?: readonly {
    use: 'interior' | 'roofed' | 'outside'
    loop2D: readonly (readonly [number, number])[]
    ceiling: number
  }[]
  grade?: import('@automataframework/core').GradeSettings
  textureFilter?: 'nearest' | 'bilinear'
  /** Replace alpha blending of camera fades with ordered coverage in colour, depth and owner. */
  ditherFades?: boolean
  opacity?: (owner: number) => number
  modelTextures?: Readonly<Record<number, TextureSource3D>>
  pointLights?: readonly PointLight3D[]
  contactPools?: readonly ContactPool3D[]
  shadows?: boolean
  sun?: Sun3D | undefined
  time?: () => number
  lessMotion?: boolean
  gridLines?: number
  lightKey?: string | { from: string; to: string; mix: number }
  atmosphere: Atmosphere3D
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
  splatLod: SplatLod3D
  lightField?: LightField3D | undefined
  textures?: Readonly<Record<string, TextureSource3D>>
  cloth?: (batch: FigureBatch3D) => ClothBinding3D | undefined
}
export const vintageDefaults3D: VintageSettings3D = {
  atmosphere: atmospherePresets3D['vintage-day']!,
  edges: false,
  hybridScreen: false,
  bloom: true,
  splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 },
}
