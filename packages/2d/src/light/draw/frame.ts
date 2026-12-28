import type { QualityLevel, Vector2D } from '@automataframework/core'
import type { Card } from '../../composition/order.ts'
import type { GroundShadow2D, LightQuality2D } from '../model/sources.ts'
import type { Lighting } from '../model/uniforms.ts'
export type { LightQuality2D } from '../model/sources.ts'

export type Caster = Vector2D & {
  id: string
  plane: number
  zoom: number
  index: number
  hand?: boolean
  shadow: GroundShadow2D
  card?: Card | undefined
}
export type Selection = Lighting & { slots: Caster[][] }
export type Frame = { quality: QualityLevel; caps: LightQuality2D; selection: Selection }
