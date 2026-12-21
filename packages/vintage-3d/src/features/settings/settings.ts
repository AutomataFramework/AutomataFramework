import type { DrawList3D, LightField3D, TextureSource3D } from '@automataframework/3d'

export function nativeGrid3D(width: number, height: number) {
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) throw RangeError('Invalid display size.')
  const scale = 360 / Math.min(width, height)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export const daylight3D = {
  day: [1.08, 1.03, 0.96],
  dusk: [1.02, 0.74, 0.64],
  night: [0.27, 0.35, 0.52],
  rain: [0.62, 0.69, 0.78],
  fog: [0.82, 0.86, 0.88],
}
export type Atmosphere3D = keyof typeof daylight3D
export type FigureBatch3D = DrawList3D['solid']['draws'][number]
export type ClothBinding3D = {
  /** Four particle indices and four weights per expanded vertex or splat. */
  attributes: Float32Array
  /** One row of RGBA displacements, refreshed each draw. */
  offsets: Float32Array<ArrayBuffer>
}
export type VintageSettings3D = {
  atmosphere: Atmosphere3D
  palette: 'off' | 'resurrect64' | readonly string[]
  edges: boolean
  hybridScreen: boolean
  bloom: boolean
  splatLod: { nearPixels: number; farPixels: number; farStride: number; nearScale: number }
  lightField?: LightField3D
  textures?: Readonly<Record<string, TextureSource3D>>
  cloth?: (batch: FigureBatch3D) => ClothBinding3D | undefined
}
export const vintageDefaults3D: VintageSettings3D = {
  atmosphere: 'day',
  palette: 'off',
  edges: false,
  hybridScreen: false,
  bloom: true,
  splatLod: { nearPixels: 120, farPixels: 28, farStride: 5, nearScale: 1.16 },
}
