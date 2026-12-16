import { expect, test } from 'bun:test'
import { createEvents } from '../../../src/features/bus/bus.ts'
import { createSavingSign } from '../../../src/features/saves-screen/sign.ts'
import { handClock } from '../../lib/hand-clock.ts'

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
