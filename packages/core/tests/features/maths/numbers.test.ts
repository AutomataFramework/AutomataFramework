import { expect, test } from 'bun:test'
import { clamp, inverseLerp, lerp, newState, random } from '../../../src/index.ts'

test('clamp: at, under and over both ends, and 0 to 1 when no ends are given', () => {
  expect(clamp(5, 2, 8)).toBe(5)
  expect(clamp(2, 2, 8)).toBe(2)
  expect(clamp(8, 2, 8)).toBe(8)
  expect(clamp(-3, 2, 8)).toBe(2)
  expect(clamp(12, 2, 8)).toBe(8)
  expect(clamp(0.4)).toBe(0.4)
  expect(clamp(-0.5)).toBe(0)
  expect(clamp(1.5)).toBe(1)
  expect(clamp(-7, -10)).toBe(-7)
})

test('lerp: exactly from at 0, exactly to at 1, and the share between', () => {
  expect(lerp(0.1, 0.7, 0)).toBe(0.1)
  expect(lerp(0.1, 0.7, 1)).toBe(0.7)
  expect(lerp(10, 20, 0.25)).toBe(12.5)
  expect(lerp(20, 10, 0.5)).toBe(15)
})

test('inverseLerp undoes lerp for 1,000 seeded triples, and is 0 when the ends are equal', () => {
  const state = newState({ init: () => ({}), update: (own) => own }, { players: 1, seed: 20261216 })
  for (let index = 0; index < 1000; index += 1) {
    const from = random(state) * 2000 - 1000
    const to = from + 1 + random(state) * 1000
    const share = random(state)
    expect(inverseLerp(from, to, lerp(from, to, share))).toBeCloseTo(share, 9)
  }
  expect(inverseLerp(4, 4, 4)).toBe(0)
  expect(inverseLerp(4, 4, 99)).toBe(0)
  // Not clamped: a value past `to` gives a share past 1.
  expect(inverseLerp(0, 10, 15)).toBe(1.5)
})
