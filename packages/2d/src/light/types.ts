import type { QualityLevel } from '@automataframework/core'

/** Selects the starting quality and overrides individual limits. */
export type LightModuleOptions2D = {
  /** The level that the game starts at. `medium` when left out. A game with a look has the level of the look. */
  quality?: QualityLevel
  /** Replaces single numbers of `lightQualityPresets2D`. Other caps keep their preset values. */
  presets?: Partial<Record<QualityLevel, Partial<LightQuality2D>>>
}

/** Limits the lighting work in a frame at one quality level. */
export type LightQuality2D = {
  /** Radial lights kept in the view, up to 32. Ambient and sun lights take no slots. */
  maximumLights: number
  /** Radial lights that can occupy a row of the map. */
  maximumShadowLights: number
  /** Edges of occluders, after the edges outside every light are left out. */
  maximumSegments: number
  /** Texels of one light in the radial shadow map, over all four faces. */
  shadowMapWidth: number
  /** Samples that a soft edge takes. 0 draws every soft edge crisp. */
  softSamples: number
  /** Output pixels. No penumbra and no blocker search is wider. */
  maximumPenumbra: number
  /** Share of the stage resolution that the light is worked out at. Always 1 with `pixelArt`. */
  lightScale: number
  /** Sprites with a ground shadow. */
  maximumGroundShadows: number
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
  /** Settings or object ids affected by each limit. */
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

export type { GroundShadow2D, Light2D } from './shaders/sources.ts'
