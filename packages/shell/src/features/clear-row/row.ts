import { clamp } from '@automataframework/core'
import { type Rect, gapBetween, gridPx } from '../touch-places/places.ts'

/** The nearest clear position on this row is either the preferred position or flush with a blocker's margin. */
export function clearRow(row: Rect, picture: Rect, others: Rect[]): Rect | undefined {
  const width = row.right - row.left
  const last = picture.right - width
  if (last < picture.left || row.top < picture.top || row.bottom > picture.bottom) return undefined
  const preferred = clamp(row.left, picture.left, last)
  const nearby = others.filter((other) => row.bottom + gridPx > other.top && row.top < other.bottom + gridPx)
  const candidates = [preferred, ...nearby.flatMap((other) => [other.right + gridPx, other.left - gridPx - width])]
  candidates.sort((first, second) => Math.abs(first - preferred) - Math.abs(second - preferred))
  for (const left of candidates) {
    if (left < picture.left || left > last) continue
    const placed = { ...row, left, right: left + width }
    if (nearby.every((other) => gapBetween(placed, other) >= gridPx)) return placed
  }
  return undefined
}

/** Keep the CSS row when it fits. On a crowded phone try again just below each neighbouring chip. */
export function slotPlace(slot: Rect, picture: Rect, others: Rect[]): Rect | undefined {
  const rows = [slot.top, ...others.map((other) => other.bottom + gridPx).filter((top) => top > slot.top)]
  for (const top of rows.toSorted((first, second) => first - second)) {
    const placed = clearRow(
      { left: slot.left, right: slot.right, top, bottom: top + (slot.bottom - slot.top) },
      picture,
      others,
    )
    if (placed) return placed
  }
  return undefined
}

// Whole-pixel translations keep replay icons sharp. Round away from the blocker only if the row still fits.
function horizontalShift(anchor: Rect, placed: Rect, picture: Rect, others: Rect[]) {
  const shift = placed.left - anchor.left
  const rounded = shift < 0 ? Math.floor(shift) : Math.ceil(shift)
  const snapped = { ...placed, left: anchor.left + rounded, right: anchor.right + rounded }
  if (snapped.left < picture.left || snapped.right > picture.right) return shift
  return others.every((other) => gapBetween(snapped, other) >= gridPx) ? rounded : shift
}

export function slotTranslation(anchor: Rect, picture: Rect, others: Rect[]) {
  const placed = slotPlace(anchor, picture, others)
  if (!placed) return ''
  return `${horizontalShift(anchor, placed, picture, others)}px ${placed.top - anchor.top}px`
}
