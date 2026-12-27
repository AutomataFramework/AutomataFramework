import type { QualityLevel, Vector2D } from '@automataframework/core'
import type { clip } from '../shaders/projection.ts'

type Piece = NonNullable<ReturnType<typeof clip>>
type Point = Vector2D & {
  type: 'point' | 'spot'
  plane: number
  radius: number
  falloff?: 'smooth' | 'linear' | 'none'
  bands?: number
  reach?: 'plane' | 'scene'
}
type Lamp = { id: string; colour: string; intensity?: number } & ({ type: 'ambient' | 'sun' } | Point)

export type Selection = {
  drawn: Lamp[]
  rows: { light: Point; pieces: Piece[] }[]
  lowered: { setting: string; reason: string }[]
}
export type Limits = {
  maximumLights: number
  maximumShadowLights: number
  maximumSegments: number
  shadowMapWidth: number
}
export type Frame = { quality: QualityLevel; caps: Limits; selection: Selection }
