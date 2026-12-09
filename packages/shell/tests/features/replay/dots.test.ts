import { expect, test } from 'bun:test'
import { dotsFor } from '../../../src/features/replay/dots.ts'

test('a round that marked nothing has a plain line', () => {
  expect(dotsFor([], 0, 600, 300)).toEqual([])
})

test('three marks are three dots, each where its tick falls on the line', () => {
  expect(dotsFor([60, 300, 540], 0, 600, 300)).toEqual([
    { tick: 60, x: 30 },
    { tick: 300, x: 150 },
    { tick: 540, x: 270 },
  ])
})

test('the line starts at the round’s first tick, not at 0', () => {
  expect(dotsFor([1100], 1000, 1200, 200)).toEqual([{ tick: 1100, x: 100 }])
})

test('a dot within 12 px of the one drawn before it is not drawn; the next is measured from the last drawn', () => {
  // At 1 px a tick: 0, 11 (too close to 0), 12 (12 from 0, drawn), 20 (8 from 12), 24 (12 from 12, drawn).
  expect(dotsFor([0, 11, 12, 20, 24], 0, 100, 100).map((dot) => dot.tick)).toEqual([0, 12, 24])
})

test('a mark dropped with the round’s head (before its first tick) or past its end is not drawn', () => {
  expect(dotsFor([100, 400, 900], 300, 800, 500).map((dot) => dot.tick)).toEqual([400])
})

test('a round of one tick puts its mark at the start of the line', () => {
  expect(dotsFor([5], 5, 5, 300)).toEqual([{ tick: 5, x: 0 }])
})
