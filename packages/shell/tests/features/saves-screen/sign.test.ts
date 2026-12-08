import { expect, test } from 'bun:test'
import { createEvents } from '../../../src/features/bus/bus.ts'
import { createSavingSign, type SignClock } from '../../../src/features/saves-screen/sign.ts'

/** A clock the test moves by hand: timers run when `to` passes them, in order. */
function handClock(): SignClock & { to(at: number): void } {
  let now = 0
  let next = 1
  const timers = new Map<number, { at: number; run: () => void }>()
  return {
    after(ms, run) {
      const id = next++
      timers.set(id, { at: now + ms, run })
      return () => void timers.delete(id)
    },
    to(at) {
      for (const [id, timer] of [...timers].toSorted(([, a], [, b]) => a.at - b.at)) {
        if (timer.at > at) continue
        now = timer.at
        timers.delete(id)
        timer.run()
      }
      now = at
    },
  }
}

test('the sign shows the moment a save is written and stays 350 ms', () => {
  const events = createEvents()
  const clock = handClock()
  const sign = createSavingSign(events, clock)
  expect(sign.get()).toBe(false)
  events.emit('saved', { slot: 'auto' })
  expect(sign.get()).toBe(true)
  clock.to(349)
  expect(sign.get()).toBe(true)
  clock.to(350)
  expect(sign.get()).toBe(false)
})

test('a second save inside the 350 ms keeps it up 350 ms from the second, never going off between', () => {
  const events = createEvents()
  const clock = handClock()
  const sign = createSavingSign(events, clock)
  const seen: boolean[] = []
  sign.listen((on) => seen.push(on))
  events.emit('saved', { slot: 'auto' })
  clock.to(200)
  events.emit('saved', { slot: '2' })
  clock.to(549)
  expect(sign.get()).toBe(true)
  clock.to(550)
  expect(sign.get()).toBe(false)
  // On once and off once: no flicker at the second save.
  expect(seen).toEqual([true, false])
})

test('nothing but a written save shows it: a failed save sends no `saved`', () => {
  const events = createEvents()
  const clock = handClock()
  const sign = createSavingSign(events, clock)
  events.emit('pause', undefined)
  events.emit('screen', { name: 'pause' })
  expect(sign.get()).toBe(false)
})
