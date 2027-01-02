import type { Json, ResourceUID, QualityLevel, GradeSettings } from '@automataframework/core'
import type { AtmosphereFields, FogFields } from '../atmospheres/files.ts'
import type { LinearColour } from '../materials/colour.ts'
import type { Light } from '../materials/light.ts'
/** Names a built-in or custom lighting model. */
export type Lighting = 'plain' | 'retro' | 'physical' | 'painted' | (string & Record<never, never>)

/** Combines a visual preset with lighting, atmosphere and filters. */
export type LookSettings = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'look3D'
  preset: string
  lighting: Lighting
  atmosphere: string
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  edges: boolean
  /** Ink and minimum depth separation for silhouettes when edges are enabled. */
  outline?: { colour?: string; depthShare?: number; depthFloor?: number }
  /** Project splats as filtered ellipses (default) or crisp circular disks. */
  splatFootprint?: 'elliptical' | 'disk'
  toneMap: 'none' | 'ACES' | 'AgX'
  filters: readonly { id: string; name: string; settings: Json; on: boolean }[]
  passes: Readonly<Record<QualityLevel, PassSettings>>
  painted?: import('./later/vertex.ts').Painted
  gridLines?: number
  /** Virtual scanlines for vertex rounding. Zero disables the pixel filter's snap. */
  vertexSnap?: number
  /** Share of affine texture interpolation. Zero keeps perspective correction. */
  affineWarp?: number
  jitter?: boolean
  ditherFades?: boolean
  splatSky?: number
}
/**
 * Controls shadow quality and rendering passes per tier. Retro, painted and physical lighting
 * support gradient or scattering skies, distance or height fog and layer or volume clouds.
 * Set volumetricFog to froxel with height fog for lit volumes on compute-capable devices.
 * All presets start with a gradient sky.
 */
export type PassSettings = import('./later/passes.ts').LaterPasses & {
  /** Use 64 cells per channel for palette lookup, or zero for an exact search. */
  paletteTable: 0 | 64
  /** Maximum number of see-through splats to sort per frame. Zero uses ordered coverage. */
  translucentSplats: number
  shadowCascades: number
  shadowReach: number
  localShadows: number
  shadowSize: 1024 | 2048
  shadowTaps: 4 | 9 | 16
  lights: number
  clusteredLights: boolean
  skyCubeSize: 64 | 128 | 256
  lightFieldCoefficients: 4 | 9
  ambientOcclusion: 'off' | 'half' | 'full'
  /** Steps towards the sun for screen-space contact shadows. Zero turns them off. */
  contactShadows: 0 | 4 | 8 | 16
  specularOcclusion: boolean
  /** Include creases and figure regions when the look draws edges. */
  outlineSeams: boolean
  /** Thresholds for the brightest channel and red minus blue. Omit to use the lighting defaults. */
  bloomKeys?: { brightness: readonly [number, number]; warmth: readonly [number, number] }
  bloom: number
  antiAliasing: 'off' | 'fast' | 'temporal' | 'edges'
  hdr: boolean
  refraction: boolean
  caustics: boolean
  waves: number
  exposure: 'off' | 'areas' | 'reduction' | 'bloom-histogram'
  pixelRatio?: number
  resolutionScale: number | 'dynamic'
  minimumScale: number
  /** Multiplies the grid line count, up to the output height. */
  lineScale: number
  /** Changes the line scale between two camera distances in metres. */
  lineDistance?: {
    near: number
    far: number
    farScale: number
    /** Quantize scaled line counts to multiples of this many lines (default 2). */
    step?: number
    /** Maximum lines changed per 25 ms. Zero snaps immediately (default 2). */
    maxRate?: number
  }
}
/** Defines sky colours and environmental lighting at a time of day. */
export type Atmosphere = AtmosphereFields & {
  format: 1
  kind: 'atmosphere3D'
  uid?: ResourceUID
  readonly id: string
  time: number
  sky: { top: LinearColour; horizon: LinearColour; ground: LinearColour }
  fog: FogFields & { colour: LinearColour; density: number; height: number; falloff: number }
  rain: number
  wind: { direction: number; speed: number }
  sun?: Extract<Light, { type: 'sun' }>
  meter: number
  gains: { exterior: number; interior: number; emission: number; bounce: number; bloom: number }
  figureRim: number
  grade: Omit<GradeSettings, 'deband'> & { deband?: boolean | 'off' | 'light' | 'strong' }
  daylight?: LinearColour
  knee?: number
  emissiveReflection?: number
  lowSun?: number
  lightKey?: string
  ambientStrength?: number
}
