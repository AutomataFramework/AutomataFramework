import { expect, test } from 'bun:test'
import { changeDetail, changeRow, debugLines, ruleRow, speedPercent } from '../../../src/features/debug-rows/rows.ts'
import { wantsDebug } from '../../../src/features/debug/debug.ts'

test('a rule row names the tick, rule and trigger', () => {
  expect(ruleRow({ tick: 12, ruleId: 'open-gate', trigger: 'use' })).toBe('tick 12  open-gate  (use)')
})

test('the debug window shows its lines in order, rounded, with the hash cut to 12 characters', () => {
  const lines = debugLines({
    fps: 59.6,
    lowest: 41.2,
    worstMs: 33.4,
    tick: 120,
    hash: 'abcdef0123456789abcdef',
    screen: 'menu',
    graphics: 'High',
    sounds: 3,
    entities: 0,
    traits: [],
    groups: [],
    sets: [],
    timers: [],
    speed: 1,
  })
  expect(lines).toEqual([
    'fps 60 (lowest 41, worst frame 33 ms)',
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
    worstMs: 17,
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
    // In the order they first ran, as the timer gives them: shown in the order they run.
    groups: [
      ['draw', 1],
      ['update', 0.123],
      ['start', 0.5],
    ],
    sets: [
      ['update/move', 0.1],
      ['update/catch stars', 0.02],
      ['draw/draw things', 0.9],
      ['start/spawn', 0.5],
    ],
    timers: [['find a path', 2.5]],
    speed: 1,
  })
  expect(lines.slice(6)).toEqual([
    'entities 4',
    'things player 1, star 3',
    'time start 0.50 ms',
    '  spawn 0.50 ms',
    'time update 0.12 ms',
    '  move 0.10 ms',
    '  catch stars 0.02 ms',
    'time draw 1.00 ms',
    '  draw things 0.90 ms',
    'timer find a path 2.50 ms',
  ])
})

test('the first line says the speed when it is not Normal, as a whole percent', () => {
  const now = {
    fps: 60,
    lowest: 60,
    worstMs: 17,
    tick: 1,
    hash: '0',
    screen: 'play',
    graphics: 'High',
    sounds: 0,
    entities: 0,
    traits: [],
    groups: [],
    sets: [],
    timers: [],
    speed: 1,
  }
  expect(debugLines({ ...now, speed: 0.25 })[0]).toBe('speed 25%')
  expect(debugLines({ ...now, speed: 10 })[0]).toBe('speed 1000%')
  expect(debugLines({ ...now, speed: 0.01 })[0]).toBe('speed 1%')
  expect(debugLines({ ...now, speed: 1 })[0]).toBe('fps 60 (lowest 60, worst frame 17 ms)')
})

test('the Speed line goes from 1% to 10 times, and a value from outside is held inside', () => {
  expect(speedPercent(0.25)).toBe(25)
  expect(speedPercent(0.001)).toBe(1)
  expect(speedPercent(40)).toBe(1000)
  expect(speedPercent(1)).toBe(100)
})

test('only ?debug in the address asks for the debug window', () => {
  expect(wantsDebug('?debug')).toBe(true)
  expect(wantsDebug('?level=2&debug')).toBe(true)
  expect(wantsDebug('?debugger=1')).toBe(false)
  expect(wantsDebug('')).toBe(false)
})

test('a change shows as its tick, key and times in a row, and once picked as its value before and after', () => {
  const change = { tick: 42, key: 'score', before: 2, after: 3, count: 1 }
  expect(changeRow(change)).toBe('tick 42  score')
  expect(changeRow({ ...change, after: 9, count: 7 })).toBe('tick 42  score  (7 times)')
  expect(changeDetail(change)).toEqual(['before 2', 'after 3'])
  // A long value is cut so it cannot fill the window; a key that was not there before reads as missing.
  const long = changeDetail({
    tick: 1,
    key: 'bag',
    before: undefined,
    after: Array.from({ length: 80 }, (_, at) => at),
    count: 1,
  })
  expect(long[0]).toBe('before missing')
  expect(long[1]?.length).toBe('after '.length + 160)
  expect(long[1]?.endsWith('...')).toBe(true)
})
