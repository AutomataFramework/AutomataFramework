import { atmospherePresets, type Atmosphere } from '../../scene.ts'
import type { ClothBinding, SplatLod3D } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import type { ContactPool, FigureBatch, LightField, TextureSource } from '../../index.ts'

/**
 * Fits a native pixel grid to a target resolution.
 * @param width - Target width.
 * @param height - Target height.
 * @param lines - Desired scanline count.
 */
export function nativeGrid(width: number, height: number, lines = 360) {
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw RangeError('Invalid display size.')
  const scale = lines ? lines / Math.min(width, height) : 1
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export type { ClothBinding }
/** Describes a point source for vintage lighting. */
export type PointLight = {
  id?: string
  position3D: Vector3D
  radius: number
  colour: readonly [number, number, number]
  strength: number
  cone?: { direction3D: Vector3D; innerCos: number; outerCos: number }
  flicker?: { amplitude: number; rate: number; seed: number }
}
export type { ContactPool }
/** Defines the direction and appearance of sunlight. */
export type Sun = {
  sunKey: string
  direction3D: Vector3D
  colour: readonly [number, number, number]
  strength: number
  shadowRadius?: number
}
/** Configures the vintage renderer's lights and display. */
export type VintageSettings = {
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
  modelTextures?: Readonly<Record<number, TextureSource>>
  pointLights?: readonly PointLight[]
  contactPools?: readonly ContactPool[]
  shadows?: boolean
  sun?: Sun | undefined
  time?: () => number
  lessMotion?: boolean
  gridLines?: number
  lightKey?: string | { from: string; to: string; mix: number }
  atmosphere: Atmosphere
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
  splatLod: SplatLod3D
  lightField?: LightField | undefined
  textures?: Readonly<Record<string, TextureSource>>
  cloth?: (batch: FigureBatch) => ClothBinding | undefined
}
/** Provides the initial vintage rendering settings. */
export const vintageDefaults: VintageSettings = {
  atmosphere: atmospherePresets['vintage-day']!,
  edges: false,
  hybridScreen: false,
  bloom: true,
  splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 },
}
