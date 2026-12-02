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
  })
  expect(lines).toEqual([
    'fps 60 (lowest 41)',
    'tick 120',
    'hash abcdef012345',
    'screen menu',
    'graphics High',
    'sounds played 3',
  ])
})

test('only ?debug in the address asks for the debug window', () => {
  expect(wantsDebug('?debug')).toBe(true)
  expect(wantsDebug('?level=2&debug')).toBe(true)
  expect(wantsDebug('?debugger=1')).toBe(false)
  expect(wantsDebug('')).toBe(false)
})
