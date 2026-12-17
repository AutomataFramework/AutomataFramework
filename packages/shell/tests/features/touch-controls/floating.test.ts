import { expect, test } from 'bun:test'
import { nearbyControl, stickPlace, stickTakes } from '../../../src/features/touch-controls/floating.ts'

// A sideways small phone's box: the stick's home low on the left, Jump low on the right.
const box = { width: 667, height: 375 }
const home = { x: 100, y: 292, radius: 52 }
const jump = { x: 600, y: 244, radius: 40 }

test('the stick takes a finger on the half of the box its home is in, never on the other half', () => {
  expect(stickTakes([200, 150], box, home, [home, jump])).toBe(true)
  expect(stickTakes([332, 150], box, home, [home, jump])).toBe(true)
  expect(stickTakes([334, 150], box, home, [home, jump])).toBe(false)
  expect(stickTakes([500, 150], box, home, [home, jump])).toBe(false)
  // A stick whose home is on the right takes the right half.
  const right = { ...home, x: 560 }
  expect(stickTakes([500, 60], box, right, [right])).toBe(true)
  expect(stickTakes([200, 60], box, right, [right])).toBe(false)
})

test('the stick never takes a finger in a control’s ring, or outside the box', () => {
  // A button on the left half: 30 px past its edge is in its ring (40 px), 45 px past is clear of it.
  const button = { x: 250, y: 100, radius: 40 }
  expect(stickTakes([250, 170], box, home, [home, button])).toBe(false)
  expect(stickTakes([250, 185], box, home, [home, button])).toBe(true)
  // The home's own ring belongs to the stick's near miss, not to a float.
  expect(stickTakes([100, 200], box, home, [home])).toBe(false)
  expect(stickTakes([-5, 150], box, home, [home])).toBe(false)
  expect(stickTakes([200, 380], box, home, [home])).toBe(false)
})

test('40 px off home floats in a short picture but stays a near miss in a larger box', () => {
  const picture = { width: 360, height: 202 }
  const stick = { x: 66, y: 138, radius: 39 }
  const thumb: [number, number] = [66, 98]
  expect(stickTakes(thumb, picture, stick, [stick])).toBe(true)
  expect(stickTakes(thumb, box, stick, [stick])).toBe(false)
  expect(stickTakes([66, 99], picture, stick, [stick])).toBe(false)
  expect(stickTakes([66, 138], picture, stick, [stick])).toBe(false)
  // Even on the stick's half a button keeps its full near-miss ring.
  const button = { x: 126, y: 98, radius: 30 }
  expect(stickTakes(thumb, picture, stick, [stick, button])).toBe(false)
  expect(nearbyControl(thumb, picture, [stick, button], stick)).toBe(1)
  expect(nearbyControl(thumb, picture, [stick, button])).toBe(0)
  expect(stickTakes([181, 98], picture, stick, [stick])).toBe(false)
})

test('the stick comes under the finger, kept whole inside the box at each corner', () => {
  expect(stickPlace([200, 150], box, 52)).toEqual([200, 150])
  expect(stickPlace([3, 4], box, 52)).toEqual([52, 52])
  expect(stickPlace([660, 4], box, 52)).toEqual([615, 52])
  expect(stickPlace([3, 370], box, 52)).toEqual([52, 323])
  expect(stickPlace([660, 370], box, 52)).toEqual([615, 323])
})

test('in a box smaller than the stick, it hugs the top left corner (a choice)', () => {
  expect(stickPlace([50, 50], { width: 100, height: 100 }, 52)).toEqual([52, 52])
})
