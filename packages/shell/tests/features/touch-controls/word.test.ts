import { expect, test } from 'bun:test'
import { compactLabel, roomIn } from '../../../src/features/touch-places/word.ts'

test('the label fits inside the circular border', () => {
  // An 80 px ring, a 16 px line: the circle inside the border is 76 px, 74.3 px wide at the line's edges, less 8.
  expect(roomIn(80, 16)).toBeCloseTo(66.3, 1)
  expect(roomIn(80, 0)).toBe(68)
  expect(roomIn(20, 40)).toBe(-8)
})

test('compact labels keep the action instead of a single key or initial', () => {
  expect(compactLabel('P · Paint')).toBe('Paint')
  expect(compactLabel('Paint')).toBe('Paint')
  expect(compactLabel('Center')).toBe('Center')
})
