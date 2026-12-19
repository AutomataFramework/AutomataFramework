import { type Rect, gridPx } from '../touch-places/places.ts'

export const outward = ({ left, top, right, bottom }: Rect): Rect => ({
  left: Math.floor(left),
  top: Math.floor(top),
  right: Math.ceil(right),
  bottom: Math.ceil(bottom),
})

/** Sweep every strip between horizontal edges. In left-edge order each obstacle ends a free run
 * or extends a blocked one, so overlapping obstacles need no separate merge. */
export function uncoveredBox(area: Rect, boxes: Rect[]): Rect {
  const obstacles = boxes
    .map(outward)
    .map(({ left, top, right, bottom }) => ({
      left: left - gridPx,
      top: top - gridPx,
      right: right + gridPx,
      bottom: bottom + gridPx,
    }))
    .toSorted((first, second) => first.left - second.left)
  const edges = new Set([area.top, area.bottom])
  for (const { top, bottom } of obstacles) {
    if (top > area.top && top < area.bottom) edges.add(top)
    if (bottom > area.top && bottom < area.bottom) edges.add(bottom)
  }
  let best = area
  let largest = 0
  let nearest = Infinity
  const consider = (left: number, right: number, top: number, bottom: number): void => {
    const width = right - left
    const size = width * (bottom - top)
    if (width < 44 || size < largest) return
    const distance = (left + right - area.left - area.right) ** 2 + (top + bottom - area.top - area.bottom) ** 2
    if (size === largest) {
      if (distance > nearest) return
      if (distance === nearest) {
        if (top > best.top) return
        if (top === best.top && left > best.left) return
        if (top === best.top && left === best.left && right <= best.right) return
      }
    }
    best = { left, right, top, bottom }
    largest = size
    nearest = distance
  }
  for (const top of edges) {
    for (const bottom of edges) {
      if (bottom - top < 44) continue
      let left = area.left
      for (const box of obstacles) {
        if (box.left >= area.right || left >= area.right) break
        if (box.bottom <= top || box.top >= bottom || box.right <= left) continue
        consider(left, box.left, top, bottom)
        left = Math.max(left, box.right)
      }
      consider(left, area.right, top, bottom)
    }
  }
  return best
}
