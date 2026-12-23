import { clamp } from '@automataframework/core'
import type { HintsNow } from '../hint-layout/reader.ts'
import type { Reach } from '../hint-layout/things.ts'
import { markerPlace } from '../hint-layout/place.ts'
import { type Rect, gapBetween } from '../touch-layout/places.ts'

type Spot = { x: number; y: number }
export type MarkerPlace = Spot & { hit: Rect; hold: Rect | undefined }

export const around = ({ x, y }: Spot, half: number): Rect => ({
  left: x - half,
  right: x + half,
  top: y - half,
  bottom: y + half,
})

/** Keep a pair of close targets full size by moving their hit boxes out from the middle, leaving the artwork still. */
export function hitBoxes(spots: Spot[], size: number, picture: Rect): Rect[] {
  const boxes = spots.map((spot) => around(spot, size / 2))
  if (spots.length < 2) return boxes
  const vertical =
    boxes.length === 2 && Math.abs(boxes[0]!.left - boxes[1]!.left) < Math.abs(boxes[0]!.top - boxes[1]!.top)
  const start = vertical ? 'top' : 'left'
  const end = vertical ? 'bottom' : 'right'
  const sorted = boxes.toSorted((first, second) => first[start] - second[start])
  // Move a run together. Splitting a third target separately would push its neighbour back over the first.
  for (let first = 0; first < sorted.length; first++) {
    let last = first
    while (last + 1 < sorted.length) {
      const before = sorted[last]!
      const next = sorted[last + 1]!
      if (gapBetween(before, next) >= 0) break
      last++
    }
    if (last === first) continue
    const length = (last - first + 1) * size
    const middle = (sorted[first]![start] + sorted[last]![end]) / 2
    const origin = clamp(middle - length / 2, picture[start], picture[end] - length)
    for (let index = first; index <= last; index++) {
      const box = sorted[index]!
      box[start] = origin + (index - first) * size
      box[end] = box[start] + size
    }
    first = last
  }
  return boxes
}

export function markerSpots(
  reach: Reach,
  toPage: HintsNow['toPage'],
  safe: DOMRect,
  size: number,
  picture: Rect,
  chips: Rect[],
) {
  return reach.things.flatMap(({ at, hints }, index) => {
    const { x, y, visible, pixelsPerUnit } = toPage(at)
    if (!visible) return []
    const spot = { index, ...markerPlace({ x: x - safe.left, y: y - safe.top }, size, picture, chips) }
    const box = hints.find((hint) => hint.box)?.box
    if (!box) return spot
    if (pixelsPerUnit !== undefined) {
      const halfWidth = (box.width * pixelsPerUnit) / 2
      const halfHeight = (box.height * pixelsPerUnit) / 2
      return {
        ...spot,
        bounds: {
          left: x - safe.left - halfWidth,
          right: x - safe.left + halfWidth,
          top: y - safe.top - halfHeight,
          bottom: y - safe.top + halfHeight,
        },
      }
    }
    const start = { x: box.x ?? at.x - box.width / 2, y: box.y ?? at.y - box.height / 2 }
    const { x: left, y: top } = toPage(start)
    const { x: right, y: bottom } = toPage({ x: start.x + box.width, y: start.y + box.height })
    return {
      ...spot,
      bounds: { left: left - safe.left, top: top - safe.top, right: right - safe.left, bottom: bottom - safe.top },
    }
  })
}
