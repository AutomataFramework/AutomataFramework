import type { Vector3D } from '@automataframework/core'
import type { FigureBatch3D, LightField3D, TextureSource3D } from '@automataframework/3d'

export function nativeGrid3D(width: number, height: number) {
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw RangeError('Invalid display size.')
  const scale = 360 / Math.min(width, height)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export const daylight3D = {
  day: [1.08, 1.03, 0.96],
  dusk: [1.14, 0.79, 0.52],
  night: [0.16, 0.27, 0.61],
  rain: [0.5, 0.62, 0.78],
  fog: [0.82, 0.86, 0.88],
}
export type Atmosphere3D = keyof typeof daylight3D
export type ClothBinding3D = {
  /** Four particle indices and four weights per expanded vertex or splat. */
  attributes: Float32Array
  /** One row of RGBA displacements, refreshed each draw. */
  offsets: Float32Array<ArrayBuffer>
}
export type PointLight3D = {
  id?: string
  position3D: Vector3D
  radius: number
  colour: readonly [number, number, number]
  strength: number
  cone?: { direction3D: Vector3D; innerCos: number; outerCos: number }
  flicker?: { amplitude: number; rate: number; seed: number }
}
export type ContactPool3D = { position3D: Vector3D; radius: number; strength: number; aspect?: number }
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
  grade?: import('@automataframework/3d').Grade3D
  textureFilter?: 'nearest' | 'bilinear'
  /** Replace alpha blending of camera fades with ordered coverage in colour, depth and owner. */
  ditherFades?: boolean
  /** Give selected mesh owners muted, vertically grained bark. */
  bark?: (owner: number) => boolean
  opacity?: (owner: number) => number
  modelTextures?: Readonly<Record<number, TextureSource3D>>
  pointLights?: readonly PointLight3D[]
  contactPools?: readonly ContactPool3D[]
  sun?: Sun3D | undefined
  time?: () => number
  lessMotion?: boolean
  ambientStrength?: number
  atmosphere: Atmosphere3D
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
  splatLod: { nearPixels: number; farPixels: number; farStride: number; nearScale: number }
  lightField?: LightField3D | undefined
  textures?: Readonly<Record<string, TextureSource3D>>
  cloth?: (batch: FigureBatch3D) => ClothBinding3D | undefined
}
export const vintageDefaults3D: VintageSettings3D = {
  atmosphere: 'day',
  edges: false,
  hybridScreen: false,
  bloom: true,
  splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 },
}
