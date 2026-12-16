import { expect, test } from 'bun:test'
import {
  type Vector2D,
  add2D,
  clampLength2D,
  distance2D,
  length2D,
  lerp2D,
  moveToward2D,
  newState,
  normalize2D,
  random,
  scale2D,
  subtract2D,
} from '../../../src/index.ts'

const a: Vector2D = { x: 3, y: -4 }
const b: Vector2D = { x: 1, y: 2 }

test('each call against written cases', () => {
  expect(add2D(a, b)).toEqual({ x: 4, y: -2 })
  expect(subtract2D(a, b)).toEqual({ x: 2, y: -6 })
  expect(scale2D(a, 2)).toEqual({ x: 6, y: -8 })
  expect(lerp2D(a, b, 0.5)).toEqual({ x: 2, y: -1 })
  expect(lerp2D(a, b, 0)).toEqual(a)
  expect(lerp2D(a, b, 1)).toEqual(b)
  expect(normalize2D(a)).toEqual({ x: 0.6, y: -0.8 })
  expect(clampLength2D(a, 10)).toEqual(a)
  expect(clampLength2D(a, 2.5)).toEqual({ x: 1.5, y: -2 })
  expect(length2D(a)).toBe(5)
  expect(distance2D({ x: 1, y: 1 }, { x: 4, y: 5 })).toBe(5)
  expect(moveToward2D({ x: 0, y: 0 }, { x: 6, y: 8 }, 5)).toEqual({ x: 3, y: 4 })
  expect(moveToward2D({ x: 0, y: 0 }, { x: 6, y: 8 }, 50)).toEqual({ x: 6, y: 8 })
})

test('normalize2D of zero is zero, and a zero length stays zero', () => {
  expect(normalize2D({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 })
  expect(clampLength2D({ x: 0, y: 0 }, 0)).toEqual({ x: 0, y: 0 })
  expect(moveToward2D(b, b, 3)).toEqual(b)
})

test('with `into` the same object comes back changed, and no other input changes', () => {
  const calls: [string, (into: Vector2D) => Vector2D][] = [
    ['add2D', (into) => add2D(a, b, into)],
    ['subtract2D', (into) => subtract2D(a, b, into)],
    ['scale2D', (into) => scale2D(a, 3, into)],
    ['lerp2D', (into) => lerp2D(a, b, 0.3, into)],
    ['normalize2D', (into) => normalize2D(a, into)],
    ['clampLength2D', (into) => clampLength2D(a, 1, into)],
    ['moveToward2D', (into) => moveToward2D(a, b, 1, into)],
  ]
  for (const [name, call] of calls) {
    const into = { x: 99, y: 99 }
    const fresh = call({ x: 0, y: 0 })
    const given = call(into)
    expect([name, given === into, given]).toEqual([name, true, fresh])
    expect([name, a, b]).toEqual([name, { x: 3, y: -4 }, { x: 1, y: 2 }])
  }
  // The caller may pass an input as `into`, to move a thing in place.
  const place = { x: 0, y: 0 }
  expect(moveToward2D(place, { x: 0, y: 10 }, 4, place)).toBe(place)
  expect(place).toEqual({ x: 0, y: 4 })
})

test('moveToward2D lands exactly on `to` when the step is long enough and never passes it, 1,000 seeded pairs', () => {
  const state = newState({ init: () => ({}), update: (own) => own }, { players: 1, seed: 7 })
  const place = (): Vector2D => ({ x: random(state) * 400 - 200, y: random(state) * 400 - 200 })
  for (let index = 0; index < 1000; index += 1) {
    const [from, to] = [place(), place()]
    const away = distance2D(from, to)
    const step = random(state) * 300
    const moved = moveToward2D(from, to, step)
    if (step >= away) expect(moved).toEqual(to)
    else {
      expect(distance2D(from, moved)).toBeCloseTo(step, 9)
      expect(distance2D(moved, to)).toBeCloseTo(away - step, 9)
      expect(distance2D(moved, to)).toBeLessThanOrEqual(away)
    }
  }
})

test('distance2D(a, b) is exactly length2D(subtract2D(a, b))', () => {
  const state = newState({ init: () => ({}), update: (own) => own }, { players: 1, seed: 11 })
  for (let index = 0; index < 200; index += 1) {
    const one = { x: random(state) * 50, y: random(state) * -50 }
    const two = { x: random(state) * 90, y: random(state) * 90 }
    expect(distance2D(one, two)).toBe(length2D(subtract2D(one, two)))
  }
})
