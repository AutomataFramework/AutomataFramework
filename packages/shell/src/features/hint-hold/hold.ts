/**
 * Hint hold: where each hollow ring's Hold chip is drawn (keys or a pad), so it covers no thing, no other chip and no
 * HUD chip, and stays whole in the picture.
 */
import { clamp } from '@automataframework/core'

import { type Rect, gapBetween, gridPx } from '../touch-places/places.ts'

type Spot = { x: number; y: number }

/**
 * Each hollow ring's Hold chip, `width` by `height`, ring by ring. A thing is taken to fill `size` px each way from its
 * marker's centre. The chip goes in the first clear row above its thing, stacking upward, then below it, stacking
 * downward: clear means whole in the picture and off `others` (HUD chips), every thing and the chips placed before.
 * With no clear row the ring gets no chip (plain Next still reaches it); the lit ring shows none.
 */
export function holdsPlace(
  rings: Spot[],
  lit: number,
  size: number,
  chip: { width: number; height: number },
  picture: Rect,
  others: Rect[],
): (Rect | undefined)[] {
  const things = rings.map(({ x, y }) => ({ left: x - size, top: y - size, right: x + size, bottom: y + size }))
  const placed: Rect[] = []
  const step = chip.height + gridPx
  return rings.map((ring, index) => {
    if (index === lit) return undefined
    const left = clamp(ring.x - chip.width / 2, picture.left, picture.right - chip.width)
    const at = (top: number): Rect => ({ left, top, right: left + chip.width, bottom: top + chip.height })
    const rows: Rect[] = []
    for (let top = ring.y - size - gridPx - chip.height; top >= picture.top; top -= step) rows.push(at(top))
    for (let top = ring.y + size + gridPx; top + chip.height <= picture.bottom; top += step) rows.push(at(top))
    const hold = rows.find((row) => [...others, ...things, ...placed].every((other) => gapBetween(row, other) > 0))
    if (hold) placed.push(hold)
    return hold
  })
}
