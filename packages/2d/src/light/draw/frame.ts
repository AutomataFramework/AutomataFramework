import type { QualityLevel, Vector2D } from '@automataframework/core'
import type { clip } from '../shaders/projection.ts'

type Piece = NonNullable<ReturnType<typeof clip>>
type Point = Vector2D & {
  softness?: number
  plane: number
  radius: number
  falloff?: 'smooth' | 'linear' | 'none'
  bands?: number
  reach?: 'plane' | 'scene'
} & ({ type: 'point' } | { type: 'spot'; direction: number; innerAngle: number; outerAngle: number })
type Lamp = { id: string; colour: string; intensity?: number; gain?: number } & ({ type: 'ambient' | 'sun' } | Point)

export type Selection = {
  drawn: Lamp[]
  rows: { light: Point; pieces: Piece[] }[]
  lowered: { setting: string; reason: string }[]
}
export type Limits = {
  softSamples: number
  maximumPenumbra: number
  maximumLights: number
  maximumShadowLights: number
  maximumSegments: number
  shadowMapWidth: number
}
export type Frame = { quality: QualityLevel; caps: Limits; selection: Selection }
