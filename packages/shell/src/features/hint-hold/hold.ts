import { clearRow } from '../clear-row/row.ts'
import { type Box, type Rect, gridPx } from '../touch-places/places.ts'

type Spot = { x: number; y: number; bounds?: Rect }

/** Reserve the drawn thing separately from the ring, which may have moved to clear a HUD chip. */
export function holdsPlace(
  rings: Spot[],
  lit: number,
  size: number,
  chip: Box,
  picture: Rect,
  others: Rect[],
): (Rect | undefined)[] {
  const blocked = [...others]
  for (const { x, y, bounds } of rings) {
    const half = bounds ? size / 2 : 22
    blocked.push({ left: x - half, top: y - half, right: x + half, bottom: y + half })
    if (bounds) blocked.push(bounds)
  }

  // CSS can round a fractional left edge down. Reserve whole pixels at each side of a blocker.
  for (const [index, block] of blocked.entries())
    blocked[index] = { ...block, left: Math.floor(block.left), right: Math.ceil(block.right) }

  return rings.map(({ x, y, bounds }, index) => {
    if (index === lit || !chip.width || !chip.height) return undefined
    const left = x - chip.width / 2
    const step = chip.height + gridPx
    const offset = (bounds ? size / 2 : 22) + gridPx
    const rows: number[] = []
    for (let top = Math.floor(y - offset - chip.height); top >= picture.top; top -= step) rows.push(top)
    for (let top = Math.ceil(y + offset); top + chip.height <= picture.bottom; top += step) rows.push(top)
    for (const top of rows) {
      const hold = clearRow({ left, top, right: left + chip.width, bottom: top + chip.height }, picture, blocked)
      if (hold) {
        blocked.push(hold)
        return hold
      }
    }
    return undefined
  })
}
