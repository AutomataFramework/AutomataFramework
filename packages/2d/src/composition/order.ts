import type { Quad } from '@automataframework/core/render'
import type { BackBuffer2D } from './types.ts'

export type Card = Quad & { effect?: { children: Card[]; margin: number } | BackBuffer2D }

export function orderCards(left: Card, right: Card) {
  return (left.layer?.order ?? 0) - (right.layer?.order ?? 0) || left.order - right.order
}
