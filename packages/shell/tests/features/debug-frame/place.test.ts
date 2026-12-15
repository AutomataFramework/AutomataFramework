import { expect, test } from 'bun:test'
import { firstClear, isDrag, openSize, placeInside } from '../../../src/features/debug-frame/place.ts'

const page = { width: 640, height: 360 }
const bar = { width: 150, height: 44 }

test('a window dragged past any edge stops with the whole of it inside the page', () => {
  expect(placeInside({ x: 900, y: 500 }, bar, page)).toEqual({ x: 490, y: 316 })
  expect(placeInside({ x: -80, y: -30 }, bar, page)).toEqual({ x: 0, y: 0 })
  expect(placeInside({ x: 900, y: -30 }, bar, page)).toEqual({ x: 490, y: 0 })
  expect(placeInside({ x: -5, y: 400 }, bar, page)).toEqual({ x: 0, y: 316 })
})

test('a window already inside stays where it was put', () => {
  expect(placeInside({ x: 12, y: 57 }, bar, page)).toEqual({ x: 12, y: 57 })
  // Just touching the far corner is inside.
  expect(placeInside({ x: 490, y: 316 }, bar, page)).toEqual({ x: 490, y: 316 })
})

test('a window bigger than the page keeps its top-left corner on the page, so its bar can still be reached', () => {
  expect(placeInside({ x: 300, y: 100 }, { width: 420, height: 420 }, { width: 360, height: 212 })).toEqual({
    x: 0,
    y: 0,
  })
})

test('the open window is 420 by 420, or the page where the page is smaller', () => {
  expect(openSize({ width: 1280, height: 720 })).toEqual({ width: 420, height: 420 })
  expect(openSize({ width: 360, height: 640 })).toEqual({ width: 360, height: 420 })
  expect(openSize({ width: 640, height: 212 })).toEqual({ width: 420, height: 212 })
})

test('a press that moves more than 6 pixels is a drag; less is a tap', () => {
  expect(isDrag({ x: 10, y: 10 }, { x: 14, y: 14 })).toBe(false)
  expect(isDrag({ x: 10, y: 10 }, { x: 16, y: 10 })).toBe(false)
  expect(isDrag({ x: 10, y: 10 }, { x: 17, y: 10 })).toBe(true)
  expect(isDrag({ x: 10, y: 10 }, { x: 10, y: 3 })).toBe(true)
})

test('the folded bar starts at the first spot that meets nothing on the page, or the first spot when none is clear', () => {
  const spots: [{ x: number; y: number }, ...{ x: number; y: number }[]] = [
    { x: 12, y: 56 },
    { x: 120, y: 12 },
    { x: 478, y: 67 },
  ]
  const chip = { x: 12, y: 12, width: 100, height: 37 }
  const stick = { x: 44, y: 71, width: 104, height: 104 }
  // Under the chip is clear of the chip, so it is taken.
  expect(firstClear(spots, bar, [chip], page)).toEqual({ x: 12, y: 56 })
  // A stick under the chip: beside the chip instead.
  expect(firstClear(spots, bar, [chip, stick], page)).toEqual({ x: 120, y: 12 })
  // Beside the chip taken by the middle chip too: under the pause button.
  expect(firstClear(spots, bar, [chip, stick, { x: 250, y: 12, width: 100, height: 37 }], page)).toEqual({
    x: 478,
    y: 67,
  })
  // A spot that leaves the page is not clear, though nothing is there.
  expect(
    firstClear(
      [
        { x: 600, y: 12 },
        { x: 120, y: 12 },
      ],
      bar,
      [],
      page,
    ),
  ).toEqual({ x: 120, y: 12 })
  // Nothing clear: the first, so it is always somewhere it can be found.
  expect(firstClear(spots, bar, [{ x: 0, y: 0, width: 640, height: 360 }], page)).toEqual({ x: 12, y: 56 })
})

test('touching edges do not meet', () => {
  const around = [{ x: 12, y: 12, width: 100, height: 37 }]
  // The second spot is clear too, so the first is taken only because touching is not meeting.
  expect(
    firstClear(
      [
        { x: 112, y: 12 },
        { x: 300, y: 200 },
      ],
      bar,
      around,
      page,
    ),
  ).toEqual({
    x: 112,
    y: 12,
  })
})
