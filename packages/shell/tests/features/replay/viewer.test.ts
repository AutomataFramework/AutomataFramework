import { expect, test } from 'bun:test'
import { ticksFromSeconds } from '@automataframework/core'
import { type ReplayPort, clock, createViewer, seconds } from '../../../src/features/replay/viewer.ts'
import { keyCommand, padCommand } from '../../../src/features/replay/commands.ts'

// Step 8 criteria 11 and 15: the viewer is a State machine (playing, paused, ended) over a port; its clock is the loop.

test('the replay clock and slider count only whole seconds, with hours from an hour', () => {
  const almost = ticksFromSeconds(3599.6)
  expect(clock(almost)).toBe('59:59')
  expect(seconds(almost)).toBe(3599)
  expect(clock(ticksFromSeconds(3600))).toBe('1:00:00')
})

/** A stand-in game: a tick it is at, and each drain with what it kept. */
function standIn(first = 100, last = 1600) {
  const heard: { drains: boolean[]; seeks: number[]; closed: number; tick: number } = {
    drains: [],
    seeks: [],
    closed: 0,
    tick: -1,
  }
  const port: ReplayPort = {
    first,
    last,
    marks: [200, 400],
    seek: (tick) => void (heard.seeks.push(tick), (heard.tick = tick)),
    step: () => void (heard.tick += 1),
    drain: (keep) => (heard.drains.push(keep), []),
    close: () => void (heard.closed += 1),
  }
  let closed = 0
  const viewer = createViewer(() => (closed += 1))
  viewer.open(port)
  return { viewer, heard, closedCount: () => closed }
}

test('it opens at the first tick, playing at Normal, with the round marks', () => {
  const { viewer, heard } = standIn()
  expect(viewer.mode.get()).toBe('playing')
  expect(viewer.speed.get()).toBe('normal')
  expect(viewer.at.get()).toEqual({ first: 100, now: 100, last: 1600 })
  expect(viewer.marks.get()).toEqual([200, 400])
  expect(heard.tick).toBe(100)
})

test('each loop step moves it one tick while playing, and not while paused', () => {
  const { viewer, heard } = standIn()
  viewer.step()
  viewer.step()
  expect(viewer.at.get().now).toBe(102)
  expect(heard.tick).toBe(102)
  viewer.command('play-or-pause')
  expect(viewer.mode.get()).toBe('paused')
  viewer.step()
  expect(viewer.at.get().now).toBe(102)
})

test('at its last tick it stops and stays ended; Watch again starts over, playing', () => {
  const { viewer } = standIn(0, 3)
  for (let n = 0; n < 5; n += 1) viewer.step()
  expect(viewer.mode.get()).toBe('ended')
  expect(viewer.at.get().now).toBe(3)
  viewer.command('play-or-pause')
  expect(viewer.mode.get()).toBe('playing')
  expect(viewer.at.get().now).toBe(0)
})

test('a jump moves 5 s and stays paused or playing; Left at 0:03 is 0:00; a jump past the end is the end', () => {
  const { viewer, heard } = standIn()
  viewer.command('jump-forward')
  expect(viewer.at.get().now).toBe(400)
  expect(viewer.mode.get()).toBe('playing')
  viewer.command('play-or-pause')
  viewer.command('go-to', 100 + 180)
  viewer.command('jump-back')
  expect(viewer.at.get().now).toBe(100)
  expect(viewer.mode.get()).toBe('paused')
  expect(heard.tick).toBe(100)
  viewer.command('go-to', 99_999)
  expect(viewer.mode.get()).toBe('ended')
  expect(viewer.at.get().now).toBe(1600)
  viewer.command('jump-back')
  expect(viewer.mode.get()).toBe('paused')
})

test('a speed change keeps the moment, and stops at Slow and at Fast', () => {
  const { viewer } = standIn()
  viewer.step()
  viewer.command('faster')
  viewer.command('faster')
  expect(viewer.speed.get()).toBe('fast')
  viewer.command('slower')
  viewer.command('slower')
  viewer.command('slower')
  expect(viewer.speed.get()).toBe('slow')
  expect(viewer.at.get().now).toBe(101)
  expect(viewer.mode.get()).toBe('playing')
})

test('what a replay hears (D5): sounds kept only at Normal playing forward; never on a jump, at Slow or at Fast', () => {
  const { viewer, heard } = standIn()
  heard.drains.length = 0
  viewer.step()
  expect(heard.drains).toEqual([true])
  viewer.command('jump-forward')
  expect(heard.drains).toEqual([true, false])
  viewer.command('faster')
  viewer.step()
  viewer.command('slower')
  viewer.command('slower')
  viewer.step()
  expect(heard.drains).toEqual([true, false, false, false])
})

test('close puts the game back and tells who opened it, once', () => {
  const { viewer, heard, closedCount } = standIn()
  viewer.command('close')
  expect(heard.closed).toBe(1)
  expect(closedCount()).toBe(1)
  viewer.step()
  expect(viewer.at.get().now).toBe(100)
})

test('the one command table: keys and pad call the same commands', () => {
  expect(keyCommand(' ')).toBe('play-or-pause')
  expect(keyCommand('ArrowLeft')).toBe('jump-back')
  expect(keyCommand('ArrowRight')).toBe('jump-forward')
  expect(keyCommand('ArrowUp')).toBe('faster')
  expect(keyCommand('ArrowDown')).toBe('slower')
  expect(keyCommand('Escape')).toBe('close')
  expect(keyCommand('a')).toBeUndefined()
  expect(padCommand('press')).toBe('play-or-pause')
  expect(padCommand('left')).toBe('jump-back')
  expect(padCommand('right')).toBe('jump-forward')
  expect(padCommand('faster')).toBe('faster')
  expect(padCommand('slower')).toBe('slower')
  expect(padCommand('up')).toBe('faster')
  expect(padCommand('down')).toBe('slower')
  expect(padCommand('back')).toBe('close')
  expect(padCommand('start')).toBeUndefined()
})
