import type { LightQuality2D } from './model/sources.ts'
import type { QualityLevel } from '@automataframework/core'

/** Selects the starting quality and overrides individual limits. */
export type LightModuleOptions2D = {
  /** The level that the game starts at. `medium` when left out. A game with a look has the level of the look. */
  quality?: QualityLevel
  /** Replaces single numbers of `lightQualityPresets2D`. Other caps keep their preset values. */
  presets?: Partial<Record<QualityLevel, Partial<LightQuality2D>>>
}

/** Counts the last frame’s lights, edges and shadows and explains any reductions. */
export type LightReport2D = {
  /** Active level for the frame. */
  quality: QualityLevel
  /** Lights kept after ranking. */
  lights: number
  /** Radial lights assigned a shadow row. */
  shadowLights: number
  /** Distinct edges in the selected shapes. */
  segments: number
  /** Pieces of edges in the instance buffer of the map pass. */
  instances: number
  /** Ground shadows within the cap. */
  groundShadows: number
  /** Affected ids and reasons. Tile blocks use object[index] in layer and row order. A device fallback names quality. */
  lowered: readonly { readonly setting: string; readonly reason: string }[]
}

/** Selects the tile layers whose solid cells block radial light. */
export type TilemapOccluder2D = {
  /** A `tilemap2D` id. */
  tilemap: string
  /** Layer ids. Every layer when left out. */
  layers?: readonly string[]
  /** As `litInside` of `occluder2D`: true keeps the tops of the walls lit. */
  litInside?: boolean
}

export type { GroundShadow2D, Light2D, LightQuality2D } from './model/sources.ts'
