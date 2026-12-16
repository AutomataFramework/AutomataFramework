import { expect, test } from 'bun:test'
import { createTimedScreen, takesFocus } from '../../../src/features/flow/timed.ts'
import { handClock } from '../../lib/hand-clock.ts'

test('a splash with skipAfter cannot be skipped until then, and moves on by itself at after', () => {
  const clock = handClock()
  const timed = createTimedScreen(clock)
  let timeouts = 0
  timed.start({ after: 4000, skipAfter: 2000 }, () => (timeouts += 1))
  expect(timed.canSkip.get()).toBe(false)
  clock.run(1999)
  expect(timed.canSkip.get()).toBe(false)
  clock.run(1)
  expect(timed.canSkip.get()).toBe(true)
  clock.run(1999)
  expect(timeouts).toBe(0)
  clock.run(1)
  expect(timeouts).toBe(1)
})

test('a screen with no skipAfter can be skipped at once, as today', () => {
  const clock = handClock()
  const timed = createTimedScreen(clock)
  let timeouts = 0
  timed.start({ after: 2800 }, () => (timeouts += 1))
  expect(timed.canSkip.get()).toBe(true)
  clock.run(2800)
  expect(timeouts).toBe(1)
  timed.start({}, () => (timeouts += 1))
  clock.run(10_000)
  expect(timeouts).toBe(1)
})

test('leaving the screen stops its waits: no timeout comes later, and nothing stays held', () => {
  const clock = handClock()
  const timed = createTimedScreen(clock)
  let timeouts = 0
  timed.start({ after: 4000, skipAfter: 2000 }, () => (timeouts += 1))
  clock.run(500)
  timed.stop()
  expect(timed.canSkip.get()).toBe(true)
  clock.run(10_000)
  expect(timeouts).toBe(0)
  // A new screen starts its own hold from zero.
  timed.start({ after: 4000, skipAfter: 2000 }, () => (timeouts += 1))
  clock.run(1000)
  expect(timed.canSkip.get()).toBe(false)
})

test('a screen opened by time takes the focus on a device with keys, never on a touch screen', () => {
  expect(takesFocus({ keyboard: false, byTime: true, touchScreen: false })).toBe(true)
  expect(takesFocus({ keyboard: false, byTime: true, touchScreen: true })).toBe(false)
  expect(takesFocus({ keyboard: false, byTime: false, touchScreen: false })).toBe(false)
  expect(takesFocus({ keyboard: true, byTime: false, touchScreen: true })).toBe(true)
})
