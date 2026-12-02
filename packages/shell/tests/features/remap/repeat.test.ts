import { expect, test } from 'bun:test'
import { createRepeater, repeatDelayMs, repeatEveryMs } from '../../../src/features/remap/repeat.ts'

test('a held direction waits 0.8 s, then repeats every 0.05 s', () => {
  expect(repeatDelayMs).toBe(800)
  expect(repeatEveryMs).toBe(50)
  const repeater = createRepeater<'up' | 'down'>()
  repeater.press('down', 0)
  expect(repeater.due(16)).toEqual([])
  expect(repeater.due(799)).toEqual([])
  expect(repeater.due(800)).toEqual(['down'])
  expect(repeater.due(816)).toEqual([])
  expect(repeater.due(849)).toEqual([])
  expect(repeater.due(850)).toEqual(['down'])
  expect(repeater.due(900)).toEqual(['down'])
})

test('a slow frame repeats once, not a burst, and the beat goes on from it', () => {
  const repeater = createRepeater<'down'>()
  repeater.press('down', 0)
  expect(repeater.due(1200)).toEqual(['down'])
  expect(repeater.due(1220)).toEqual([])
  expect(repeater.due(1250)).toEqual(['down'])
})

test('letting go stops the repeat, and pressing again waits the whole delay again', () => {
  const repeater = createRepeater<'up' | 'down'>()
  repeater.press('down', 0)
  expect(repeater.due(800)).toEqual(['down'])
  repeater.release('down')
  expect(repeater.due(900)).toEqual([])
  repeater.press('down', 1000)
  expect(repeater.due(1500)).toEqual([])
  expect(repeater.due(1800)).toEqual(['down'])
})

test('pressing a direction already held does not restart its wait', () => {
  const repeater = createRepeater<'down'>()
  repeater.press('down', 0)
  repeater.press('down', 500)
  expect(repeater.due(800)).toEqual(['down'])
})

test('each direction keeps its own time, and letting go of all stops every one', () => {
  const repeater = createRepeater<'up' | 'down'>()
  repeater.press('down', 0)
  repeater.press('up', 400)
  expect(repeater.due(800)).toEqual(['down'])
  expect(repeater.due(1200)).toEqual(['down', 'up'])
  repeater.releaseAll()
  expect(repeater.due(2000)).toEqual([])
})

test('starting the wait again keeps a held direction still for a whole wait, then it repeats', () => {
  const repeater = createRepeater<'down'>()
  repeater.press('down', 0)
  expect(repeater.due(1000)).toEqual(['down'])
  repeater.restart(1020)
  expect(repeater.due(1100)).toEqual([])
  expect(repeater.due(1819)).toEqual([])
  expect(repeater.due(1820)).toEqual(['down'])
})
