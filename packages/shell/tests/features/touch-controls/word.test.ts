import { expect, test } from 'bun:test'
import { roomIn, shownWord } from '../../../src/features/touch-controls/word.ts'

test('a button shows its whole word when its line fits inside the ring, else its first letter (criterion 15)', () => {
  // An 80 px ring, a 16 px line: the circle inside the border is 76 px, 74.3 px wide at the line's edges, less 8.
  expect(roomIn(80, 16)).toBeCloseTo(66.3, 1)
  expect(roomIn(80, 0)).toBe(68)
  expect(roomIn(20, 40)).toBe(-8)
  expect(shownWord('Jump', 62, 16, 80)).toBe('Jump')
  expect(shownWord('Jump', 67, 16, 80)).toBe('J')
  expect(shownWord('Saltar', 50, 16, 60)).toBe('S')
  // A letter made of two code units stays whole.
  expect(shownWord('𝒜bcdefghijkl', 200, 16, 80)).toBe('𝒜')
})
