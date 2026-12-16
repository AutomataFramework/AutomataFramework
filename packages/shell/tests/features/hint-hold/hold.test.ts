import { expect, test } from 'bun:test'

import { holdsPlace } from '../../../src/features/hint-hold/hold.ts'
import { markerPlace } from '../../../src/features/hint-place/place.ts'
import { type Rect, gapBetween } from '../../../src/features/touch-places/places.ts'

/** The room a thing takes under its marker: the marker's centre, `size` px each way. */
const room = ({ x, y }: { x: number; y: number }, size: number): Rect => ({
  left: x - size,
  top: y - size,
  right: x + size,
  bottom: y + size,
})
/** What every placed chip must be: whole in the picture, off the others, off every thing and off each other. */
function checked(chips: (Rect | undefined)[], rings: { x: number; y: number }[], picture: Rect, others: Rect[]) {
  const shown = chips.filter((chip) => chip !== undefined)
  for (const [index, chip] of shown.entries()) {
    expect(chip.top).toBeGreaterThanOrEqual(picture.top)
    expect(chip.bottom).toBeLessThanOrEqual(picture.bottom)
    expect(chip.left).toBeGreaterThanOrEqual(picture.left)
    expect(chip.right).toBeLessThanOrEqual(picture.right)
    for (const other of [...others, ...rings.map((ring) => room(ring, 22)), ...shown.slice(index + 1)])
      expect(gapBetween(chip, other)).toBeGreaterThan(0)
  }
}

test("a Hold chip sits above its thing, below it when above meets a HUD chip, and stays whole at the picture's sides", () => {
  const picture = { left: 0, top: 0, right: 640, bottom: 360 }
  const chip = { width: 120, height: 28 }
  expect(holdsPlace([{ x: 300, y: 200 }], -1, 22, chip, picture, [])[0]).toEqual({
    left: 240,
    top: 142,
    right: 360,
    bottom: 170,
  })
  // A HUD chip over the thing: the marker moved below it, and the Hold chip goes below the marker, not back on the chip.
  const hud = { left: 12, top: 12, right: 140, bottom: 60 }
  const marker = markerPlace({ x: 30, y: 40 }, 22, picture, [hud])
  const below = holdsPlace([marker], -1, 22, chip, picture, [hud])
  expect(below[0]?.top).toBe(marker.y + 22 + 8)
  checked(below, [marker], picture, [hud])
  // Near either side it is moved in, whole.
  expect(holdsPlace([{ x: 10, y: 200 }], -1, 22, chip, picture, [])[0]?.left).toBe(0)
  expect(holdsPlace([{ x: 635, y: 200 }], -1, 22, chip, picture, [])[0]?.right).toBe(640)
  // At the top of the picture there is no room above: below.
  expect(holdsPlace([{ x: 300, y: 20 }], -1, 22, chip, picture, [])[0]?.top).toBe(20 + 22 + 8)
})

test('10a review I1: two hollow rings 56 px apart stack their wide Hold chips upward, off each other and off the things', () => {
  const picture = { left: 0, top: 0, right: 1280, bottom: 720 }
  const chip = { width: 226, height: 34 }
  const rings = [
    { x: 344, y: 300 },
    { x: 400, y: 300 },
  ]
  const chips = holdsPlace(rings, -1, 22, chip, picture, [])
  expect(chips.every((one) => one !== undefined && one.bottom <= 300 - 22)).toBe(true)
  checked(chips, rings, picture, [])
  // The lit thing shows no Hold chip, so the one after it takes the first row.
  const [lit, beside] = holdsPlace(rings, 0, 22, chip, picture, [])
  expect(lit).toBeUndefined()
  expect(beside?.bottom).toBe(300 - 22 - 8)
})

test('10a review I1: three hollow rings get three clear Hold chips; two rings by the bottom edge stay inside the picture', () => {
  const picture = { left: 0, top: 0, right: 1280, bottom: 720 }
  const chip = { width: 226, height: 34 }
  const three = [
    { x: 344, y: 300 },
    { x: 400, y: 300 },
    { x: 456, y: 300 },
  ]
  const placed = holdsPlace(three, -1, 22, chip, picture, [])
  expect(placed.filter((one) => one !== undefined)).toHaveLength(3)
  checked(placed, three, picture, [])
  const low = [
    { x: 344, y: 700 },
    { x: 400, y: 700 },
  ]
  const edge = holdsPlace(low, -1, 22, chip, picture, [])
  expect(edge.filter((one) => one !== undefined)).toHaveLength(2)
  checked(edge, low, picture, [])
})

test('10a review I1: a ring with no clear place anywhere gets no Hold chip (plain Next still reaches it)', () => {
  // A picture only as tall as the thing: no row above or below is free.
  const picture = { left: 0, top: 0, right: 640, bottom: 60 }
  expect(holdsPlace([{ x: 300, y: 30 }], -1, 22, { width: 120, height: 28 }, picture, [])).toEqual([undefined])
})
