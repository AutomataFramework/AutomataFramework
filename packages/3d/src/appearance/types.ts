import type { Json, ResourceUID, QualityLevel } from '@automataframework/core'
import type { GradeSettings } from '@automataframework/core'
import type { LinearColour3D } from '../materials/colour.ts'
import type { Light3D } from '../materials/light.ts'
export type Lighting3D = 'plain' | 'retro' | 'physical' | (string & Record<never, never>)

export type LookSettings3D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'look3D'
  preset: string
  lighting: Lighting3D
  atmosphere: string
  textures: 'source' | 'palette'
  textureFilter: 'nearest' | 'bilinear'
  edges: boolean
  toneMap: 'none' | 'ACES' | 'AgX'
  filters: readonly { id: string; name: string; settings: Json; on: boolean }[]
  passes: Readonly<Record<QualityLevel, PassSettings3D>>
  gridLines?: number
  jitter?: boolean
  ditherFades?: boolean
  splatSky?: number
  /** @deprecated Temporary, for the approved Vintage pictures. M4A.0 deletes it (section 5.6). */
  hybridScreen?: boolean
}
export type PassSettings3D = {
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
  specularOcclusion: boolean
  bloom: number
  antiAliasing: 'off' | 'fast' | 'temporal'
  hdr: boolean
  refraction: boolean
  caustics: boolean
  waves: number
  exposure: 'off' | 'areas' | 'reduction' | 'bloom-histogram'
  pixelRatio?: number
  resolutionScale: number | 'dynamic'
  minimumScale: number
}
export type Atmosphere3D = {
  format: 1
  kind: 'atmosphere3D'
  uid?: ResourceUID
  readonly id: string
  time: number
  sky: { top: LinearColour3D; horizon: LinearColour3D; ground: LinearColour3D }
  fog: { colour: LinearColour3D; density: number; height: number; falloff: number }
  rain: number
  wind: { direction: number; speed: number }
  sun?: Extract<Light3D, { type: 'sun' }>
  meter: number
  gains: { exterior: number; interior: number; emission: number; bounce: number; bloom: number }
  figureRim: number
  grade: GradeSettings
  daylight?: LinearColour3D
  knee?: number
  emissiveReflection?: number
  lowSun?: number
  lightKey?: string
  ambientStrength?: number
}
