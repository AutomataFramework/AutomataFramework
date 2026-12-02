import { expect, test } from 'bun:test'
import { debugLines, wantsDebug } from '../../../src/features/debug/debug.ts'

test('the debug window shows its lines in order, rounded, with the hash cut to 12 characters', () => {
  const lines = debugLines({
    fps: 59.6,
    lowest: 41.2,
    tick: 120,
    hash: 'abcdef0123456789abcdef',
    screen: 'menu',
    graphics: 'High',
    sounds: 3,
    entities: 0,
    traits: [],
    groups: [],
    sets: [],
  })
  expect(lines).toEqual([
    'fps 60 (lowest 41)',
    'tick 120',
    'hash abcdef012345',
    'screen menu',
    'graphics High',
    'sounds played 3',
    'entities 0',
  ])
})

test('with things and systems, it shows the count per trait and each group and set time', () => {
  const lines = debugLines({
    fps: 60,
    lowest: 60,
    tick: 1,
    hash: '0',
    screen: 'play',
    graphics: 'High',
    sounds: 0,
    entities: 4,
    traits: [
      ['player', 1],
      ['star', 3],
    ],
    groups: [
      ['update', 0.123],
      ['draw', 1],
    ],
    sets: [
      ['update/move', 0.1],
      ['update/catch stars', 0.02],
      ['draw/draw things', 0.9],
    ],
  })
  expect(lines.slice(6)).toEqual([
    'entities 4',
    'things player 1, star 3',
    'time update 0.12 ms (move 0.10, catch stars 0.02)',
    'time draw 1.00 ms (draw things 0.90)',
  ])
})

test('only ?debug in the address asks for the debug window', () => {
  expect(wantsDebug('?debug')).toBe(true)
  expect(wantsDebug('?level=2&debug')).toBe(true)
  expect(wantsDebug('?debugger=1')).toBe(false)
  expect(wantsDebug('')).toBe(false)
})
