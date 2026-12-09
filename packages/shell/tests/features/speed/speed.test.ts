import { expect, test } from 'bun:test'
import { speedOf } from '../../../src/features/speed/speed.ts'

// Step 8 criterion 7: one place works out the speed the game runs at, in play and in a replay.

const plain = { replay: null, gameSpeed: 100, slow: 1, lessMotion: false, debug: 1 } as const

test('with nothing set the game runs at Normal', () => {
  expect(speedOf(plain)).toBe(1)
})

test('in play: the player Game speed alone is its share of Normal', () => {
  expect(speedOf({ ...plain, gameSpeed: 70 })).toBeCloseTo(0.7)
  expect(speedOf({ ...plain, gameSpeed: 50 })).toBeCloseTo(0.5)
})

test('in play: the slow moment alone, and skipped while Less motion is on', () => {
  expect(speedOf({ ...plain, slow: 0.5 })).toBeCloseTo(0.5)
  expect(speedOf({ ...plain, slow: 0.5, lessMotion: true })).toBe(1)
})

test('in play: the debug window speed alone', () => {
  expect(speedOf({ ...plain, debug: 10 })).toBe(10)
  expect(speedOf({ ...plain, debug: 0.25 })).toBeCloseTo(0.25)
})

test('in play: the three together multiply', () => {
  expect(speedOf({ ...plain, gameSpeed: 50, slow: 0.5, debug: 2 })).toBeCloseTo(0.5)
})

test('in a replay: its own speed, not Game speed, times the slow moment and the debug window', () => {
  expect(speedOf({ ...plain, replay: 'slow', gameSpeed: 50 })).toBeCloseTo(0.5)
  expect(speedOf({ ...plain, replay: 'normal', gameSpeed: 50 })).toBe(1)
  expect(speedOf({ ...plain, replay: 'fast', gameSpeed: 50 })).toBe(2)
  expect(speedOf({ ...plain, replay: 'fast', slow: 0.5, debug: 3 })).toBeCloseTo(3)
  expect(speedOf({ ...plain, replay: 'fast', slow: 0.5, lessMotion: true })).toBe(2)
})

test('held between a hundredth and ten times', () => {
  expect(speedOf({ ...plain, gameSpeed: 50, slow: 0.01, debug: 0.01 })).toBe(0.01)
  expect(speedOf({ ...plain, replay: 'fast', debug: 10 })).toBe(10)
})
