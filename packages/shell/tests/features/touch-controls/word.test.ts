import { expect, test } from 'bun:test'
import { roomIn, shownWord } from '../../../src/features/touch-controls/word.ts'

test('a button shows its whole word when it fits inside the ring, else its first letter (criterion 15)', () => {
  expect(roomIn(80)).toBe(52)
  expect(shownWord('Jump', 50, 80)).toBe('Jump')
  expect(shownWord('Jump', 53, 80)).toBe('J')
  expect(shownWord('Saltar', 60, 60)).toBe('S')
  // A letter made of two code units stays whole.
  expect(shownWord('𝒜bcdefghijkl', 200, 80)).toBe('𝒜')
})
