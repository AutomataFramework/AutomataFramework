import { defaultSplatLod } from '../../figure-draw/render/shared.ts'
import { atmospherePresets, type Atmosphere } from '../../scene.ts'
import type { SplatLod3D } from '../../figure-draw/render/shared.ts'
import type { Vector3D } from '@automataframework/core'
import type { BuiltMesh, ContactPool, LightField, TextureSource } from '../../index.ts'

/** One local light shared by both looks. */
export type PointLight = import('../../light/lamps.ts').LookLamp
export type { ContactPool }
/** Defines the direction and appearance of sunlight. */
export type Sun = {
  sunKey?: string
  lux?: number
  shadow?: boolean
  direction3D: Vector3D
  colour: readonly [number, number, number]
  strength: number
  shadowRadius?: number
}
/** Configures the vintage renderer's lights and display. */
export type RetroSettings = {
  doors?: () => readonly { min3D: Vector3D; max3D: Vector3D }[]
  sectors?: import('../../look/weather/layers.ts').Sectors
  weatherLayers?: import('../../look/weather/layers.ts').WeatherLayers
  grade?: import('@automataframework/core').GradeSettings
  textureFilter?: 'nearest' | 'bilinear'
  /** Replace alpha blending of camera fades with ordered coverage in colour, depth and owner. */
  ditherFades?: boolean
  opacity?: (owner: number) => number
  modelTextures?: Readonly<Record<number, TextureSource>>
  pointLights?: readonly PointLight[]
  contactPools?: readonly ContactPool[]
  shadows?: boolean
  water?: import('../../render-graph/stages/water.ts').Water | undefined
  sun?: Sun | undefined
  time?: () => number
  lessMotion?: boolean
  gridLines?: number
  lightKey?: string | { from: string; to: string; mix: number }
  atmosphere: Atmosphere
  figures?: import('../../render-graph/look.ts').FigureShaders
  outline?: import('../../appearance/types.ts').LookSettings['outline']
  edges: boolean
  bloom: boolean
  splatLod: SplatLod3D
  lightmap?: TextureSource
  bakedMeshes?: ReadonlyMap<BuiltMesh, TextureSource> | undefined
  lightField?: LightField | undefined
  textures?: Readonly<Record<string, TextureSource>>
}
/** Provides the initial vintage rendering settings. */
export const retroDefaults: RetroSettings = {
  atmosphere: atmospherePresets['vintage-day']!,
  edges: false,
  bloom: true,
  splatLod: { ...defaultSplatLod },
}
