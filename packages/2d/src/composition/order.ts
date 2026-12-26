import type { Json, Rectangle, Vector2D } from '@automataframework/core'
import type { Quad } from '@automataframework/core/render'
export type Group2D = { opacity?: number; shader?: string; params?: Readonly<Record<string, Json>>; margin?: number }
/** The crop starts at the top left of the view. Omit it to copy the whole view. */
export type BackBuffer2D = { area?: Rectangle }
export type Occluder2D = { polygon: readonly Vector2D[]; oneWay?: boolean }
export type Card = Quad & { effect?: { children: Card[]; margin: number } | BackBuffer2D }

export function orderCards(left: Card, right: Card) {
  return (left.layer?.order ?? 0) - (right.layer?.order ?? 0) || left.order - right.order
}
