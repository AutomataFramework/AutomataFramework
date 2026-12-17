import { expect, test } from 'bun:test'
import { popup, takePopupDetails, takePopups } from '../../../src/index.ts'

test('popup only queues a message name, once per name between reads, with a limit so a replay cannot fill memory', () => {
  takePopups()
  popup('foundKey')
  popup('foundKey')
  popup('doorOpen')
  expect(takePopups()).toEqual(['foundKey', 'doorOpen'])
  expect(takePopups()).toEqual([])
  for (let i = 0; i < 10_000; i += 1) popup(`w${i}`)
  expect(takePopups().length).toBeLessThanOrEqual(16)
})

test('the same word can address each player and everyone once, in request order', () => {
  takePopups()
  popup('foundKey', { player: 0 })
  popup('foundKey', { player: 1 })
  popup('foundKey')
  popup('foundKey', { player: 0 })
  expect(takePopupDetails()).toEqual([
    { word: 'foundKey', player: 0 },
    { word: 'foundKey', player: 1 },
    { word: 'foundKey' },
  ])
  expect(takePopups()).toEqual([])
  popup('doorOpen', { player: 2 })
  expect(takePopups()).toEqual(['doorOpen'])
  expect(takePopupDetails()).toEqual([])
})
