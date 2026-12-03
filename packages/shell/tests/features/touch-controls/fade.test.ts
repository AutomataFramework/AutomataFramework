import { expect, test } from 'bun:test'
import { strengthOf } from '../../../src/features/touch-controls/fade.ts'

test('the buttons show at their own strength for two seconds after a touch, then at 30% at most', () => {
  expect(strengthOf(1, 500, false)).toBe(1)
  expect(strengthOf(1, 1999, false)).toBe(1)
  expect(strengthOf(1, 2000, false)).toBe(0.3)
  expect(strengthOf(0.5, 3500, false)).toBe(0.3)
  // Their own strength, when it is lower, is never raised to 30%.
  expect(strengthOf(0.3, 3500, false)).toBe(0.3)
  expect(strengthOf(0.5, 100, false)).toBe(0.5)
})

test('while they are being moved they never fade', () => {
  expect(strengthOf(1, 60_000, true)).toBe(1)
})
