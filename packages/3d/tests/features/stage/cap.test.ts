// Criterion 11: the stage draws at most its cap of frames a second, counted over one second of a fake clock.
import { expect, test } from 'bun:test'
import { frameCap } from '../../../src/features/stage/cap.ts'

/** How many frames are drawn in one second when the screen asks `rate` times a second, each a little early or late. */
function drawnIn(cap: 30 | 60, rate: number, wobble = 0): number {
  const gate = frameCap(cap)
  let drawn = 0
  for (let n = 0; n < rate; n += 1) {
    const time = (n * 1000) / rate + (n % 2 === 0 ? wobble : -wobble)
    if (gate.ready(time)) drawn += 1
  }
  return drawn
}

test('a cap of 60 draws 60 frames a second on a 60, a 120 and a 144 a second screen', () => {
  expect(drawnIn(60, 60)).toBe(60)
  expect(drawnIn(60, 60, 1)).toBe(60)
  expect(drawnIn(60, 120)).toBe(60)
  expect(drawnIn(60, 144)).toBeGreaterThanOrEqual(58)
  expect(drawnIn(60, 144)).toBeLessThanOrEqual(60)
})

test('a cap of 30 draws 30 frames a second, however fast the screen asks', () => {
  expect(drawnIn(30, 60)).toBe(30)
  expect(drawnIn(30, 60, 1)).toBe(30)
  expect(drawnIn(30, 120)).toBe(30)
  expect(drawnIn(30, 240)).toBe(30)
})

test('a slow screen draws every frame it asks for', () => {
  expect(drawnIn(60, 30)).toBe(30)
  expect(drawnIn(30, 20)).toBe(20)
})
