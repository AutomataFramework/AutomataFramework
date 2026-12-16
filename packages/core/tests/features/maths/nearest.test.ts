import { expect, test } from 'bun:test'
import { nearestIndex2D } from '../../../src/index.ts'

test('nearestIndex2D: -1 for none, 0 for one, the first on a tie, the nearer of two', () => {
  const from = { x: 10, y: 10 }
  expect(nearestIndex2D(from, [])).toBe(-1)
  expect(nearestIndex2D(from, [{ x: 500, y: -40 }])).toBe(0)
  expect(
    nearestIndex2D(from, [
      { x: 13, y: 14 },
      { x: 7, y: 6 },
    ]),
  ).toBe(0)
  expect(
    nearestIndex2D(from, [
      { x: 30, y: 10 },
      { x: 10, y: 21 },
    ]),
  ).toBe(1)
})
