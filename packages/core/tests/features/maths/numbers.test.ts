import { expect, test } from 'bun:test'
import { compareNames } from '../../../src/numbers/compare.ts'
import { clamp, inverseLerp, lerp, seededRandom } from '../../../src/index.ts'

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
  const draw = seededRandom(20261216)
  for (let index = 0; index < 1000; index += 1) {
    const from = draw() * 2000 - 1000
    const to = from + 1 + draw() * 1000
    const share = draw()
    expect(inverseLerp(from, to, lerp(from, to, share))).toBeCloseTo(share, 9)
  }
  expect(inverseLerp(4, 4, 4)).toBe(0)
  expect(inverseLerp(4, 4, 99)).toBe(0)
  // Not clamped: a value past `to` gives a share past 1.
  expect(inverseLerp(0, 10, 15)).toBe(1.5)
})

test('marker ids and subject keys compare equal on ties and reverse order when swapped', () => {
  for (const name of ['step', 'entity:name:ant']) {
    expect(compareNames(name, name)).toBe(0)
    expect(compareNames(name, name + 's')).toBe(-1)
    expect(compareNames(name + 's', name)).toBe(1)
  }
})
