import type { QualityLevel, Vector2D } from '@automataframework/core'
import type { Card } from '../../composition/order.ts'
import type { GroundShadow2D } from '../model/sources.ts'
import type { Lighting, Limits } from '../model/uniforms.ts'
export type { Limits } from '../model/uniforms.ts'

export type Caster = Vector2D & {
  id: string
  plane: number
  zoom: number
  index: number
  shadow: GroundShadow2D
  card?: Card | undefined
}
export type Selection = Lighting & { slots: Caster[][] }
export type Frame = { quality: QualityLevel; caps: Limits; selection: Selection }
