import { expect, test } from 'bun:test'
import { type State, randomInteger } from '@automataframework/core'
import type { Rect } from '../../../src/features/touch-places/places.ts'
import { uncoveredBox } from '../../../src/features/uncovered-view/box.ts'

const area = { left: 0, top: 0, right: 150, bottom: 150 }

/** Independent of the strip sweep. Enumerate all four edges, reject blocked rectangles, then sort the rest. */
function exhaustive(boxes: Rect[]): Rect {
  const candidates: Rect[] = []
  const starts = [area.left, ...boxes.map((box) => box.right + 8)]
  const ends = [area.right, ...boxes.map((box) => box.left - 8)]
  const tops = [area.top, ...boxes.map((box) => box.bottom + 8)]
  const bottoms = [area.bottom, ...boxes.map((box) => box.top - 8)]
  for (const left of starts) {
    for (const right of ends) {
      if (right - left < 44) continue
      for (const top of tops) {
        for (const bottom of bottoms) {
          if (bottom - top < 44) continue
          if (
            boxes.every(
              (box) => right + 8 <= box.left || left - 8 >= box.right || bottom + 8 <= box.top || top - 8 >= box.bottom,
            )
          )
            candidates.push({ left, right, top, bottom })
        }
      }
    }
  }
  return (
    candidates.toSorted(
      (first, second) =>
        size(second) - size(first) ||
        distance(first) - distance(second) ||
        first.top - second.top ||
        first.left - second.left ||
        width(second) - width(first),
    )[0] ?? area
  )
}

const width = (box: Rect) => box.right - box.left
const size = (box: Rect) => width(box) * (box.bottom - box.top)
const distance = (box: Rect) => ((box.left + box.right) / 2 - 75) ** 2 + ((box.top + box.bottom) / 2 - 75) ** 2

test('G3: 300 seeded layouts agree with exhaustive search in three orders', () => {
  // With this grid, seed 228 needs the nearer centre and seed 208 needs the further left rectangle.
  for (let seed = 1; seed <= 300; seed++) {
    const dice = { seed } as State<unknown>
    const boxes = Array.from({ length: 1 + (seed % 8) }, () => {
      const left = randomInteger(dice, 0, 25) * 5
      const top = randomInteger(dice, 0, 25) * 5
      return { left, top, right: left + randomInteger(dice, 1, 5) * 5, bottom: top + randomInteger(dice, 1, 5) * 5 }
    })
    const expected = exhaustive(boxes)
    const shuffled = boxes
      .map((box) => ({ box, order: randomInteger(dice, 0, 1000) }))
      .toSorted((first, second) => first.order - second.order)
      .map((entry) => entry.box)
    for (const order of [boxes, boxes.toReversed(), shuffled]) {
      expect({ seed, clear: uncoveredBox(area, order) }).toEqual({ seed, clear: expected })
    }
  }
})
