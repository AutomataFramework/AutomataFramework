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

type Base = {
  /** Names the light for the action `light2D`, for `groundShadow2D` and for the report. */
  id: string
  /** `#rrggbb`. */
  colour: string
  /** Multiplies the colour. 1 when left out. */
  intensity?: number
  /** The fields of `flicker` of `light3D`, with the same meaning. */
  flicker?: { amount: number; speed: number; seed?: number }
}
type Radial = Base & {
  /** Stage pixels, over 0. The light ends there. */
  radius: number
  /** How the light fades from its middle to `radius`. `smooth` when left out. `none` is one flat disc. */
  falloff?: 'smooth' | 'linear' | 'none'
  /** Cuts the fade into this many flat steps, for pixel art. Left out, the fade has no steps. */
  bands?: number
  /** False lets the light pass every occluder. True when left out. */
  castsShadow?: boolean
  /** Stage pixels. The radius of the source. Zero gives a crisp edge. */
  softness?: number
  /** `plane` lights the cards of the light's own plane. `scene` lights every plane that receives light. `plane` when left out. */
  reach?: 'plane' | 'scene'
  /** Stage pixels above the floor, over 0. A ground shadow and a look read it. 32 when left out. */
  height?: number
}
/** A scene light in stage pixels and clockwise degrees. */
export type Light2D =
  /** Light with no place and no direction. It sets how dark the unlit part of the scene is. */
  | (Base & { type: 'ambient' })
  /** Light from far away. It lights like `ambient` and aims every ground shadow. */
  | (Base & {
      type: 'sun'
      /** Clockwise degrees, the way that the light travels across the floor. 0 points right. */
      direction: number
      /** Degrees above the floor, over 0 and at most 90. Lower gives a longer ground shadow. */
      elevation: number
    })
  | (Radial & { type: 'point' })
  | (Radial & {
      type: 'spot'
      /** Clockwise degrees, added to `rotation` of the object. 0 points right. */
      direction: number
      /** Degrees, the whole angle of the full-strength cone. At least 0. */
      innerAngle: number
      /** Degrees, the whole angle where the light ends. At least `innerAngle`, over 0 and under 360. */
      outerAngle: number
    })

/** Selects the tile layers whose solid cells block radial light. */
export type TilemapOccluder2D = {
  /** A `tilemap2D` id. */
  tilemap: string
  /** Layer ids. Every layer when left out. */
  layers?: readonly string[]
  /** As `litInside` of `occluder2D`: true keeps the tops of the walls lit. */
  litInside?: boolean
}

/** Projects the current picture onto the floor beneath its anchor. */
export type GroundShadow2D = {
  /** The point of the picture that stands on the floor, from 0 to 1 across and down. `[0.5, 1]` when left out. */
  anchor?: readonly [number, number]
  /** A `light2D` id. Left out, the `sun` of the scene, or else the two radial lights with the largest weight at the feet. */
  light?: string
  /** `light` turns the figure to its light before it is projected. `card` projects the flat card as it stands. `light` when left out. */
  facing?: 'light' | 'card'
  /** Share by which the floor is squashed along the view, over 0 and at most 1. 1 is a floor that is seen from straight above. 0.5 when left out. */
  flatten?: number
  /** From 0 to 1, how far the shadow darkens the floor. 0.35 when left out. */
  opacity?: number
  /** A share of alpha. A texel below it throws no shadow. Left out, `cutout` of the sprite, or 0.5 when that is 0. */
  cutout?: number
  /** Stage pixels. The longest that the shadow may grow. Left out, twice the height of the picture. */
  maximumLength?: number
  /** The place of the shadow in the draw order of its plane, on the scale of `order` of a sprite. 0 when left out. */
  order?: number
  /** Share of the width of the picture as drawn that the contact blob at the feet spans, from 0 to 1. 0 draws none. 0.5 when left out. */
  contact?: number
}
