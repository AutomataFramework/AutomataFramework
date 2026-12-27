import type { Json, Rectangle, Vector2D } from '@automataframework/core'

/** Configures opacity, shading and padding for a group of draws. */
export type Group2D = { opacity?: number; shader?: string; params?: Readonly<Record<string, Json>>; margin?: number }
/** The crop starts at the top left of the view. Omit it to copy the whole view. */
export type BackBuffer2D = { area?: Rectangle }
/** Defines the boundary of a shadow caster and whether it blocks from only one side. */
export type Occluder2D = { polygon: readonly Vector2D[]; oneWay?: boolean; litInside?: boolean }
