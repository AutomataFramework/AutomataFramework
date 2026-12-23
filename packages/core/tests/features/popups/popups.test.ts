import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { popup, takePopupDetails, takePopups } from '../../../src/index.ts'

test('popup only queues a message name, once per name between reads, with a limit so a replay cannot fill memory', () => {
  const simulation = testSimulation()
  takePopups(simulation)
  popup(simulation, 'foundKey')
  popup(simulation, 'foundKey')
  popup(simulation, 'doorOpen')
  expect(takePopups(simulation)).toEqual(['foundKey', 'doorOpen'])
  expect(takePopups(simulation)).toEqual([])
  for (let i = 0; i < 10_000; i += 1) popup(simulation, `w${i}`)
  expect(takePopups(simulation).length).toBeLessThanOrEqual(16)
})

test('the same word can address each player and everyone once, in request order', () => {
  const simulation = testSimulation()
  takePopups(simulation)
  popup(simulation, 'foundKey', { player: 0 })
  popup(simulation, 'foundKey', { player: 1 })
  popup(simulation, 'foundKey')
  popup(simulation, 'foundKey', { player: 0 })
  expect(takePopupDetails(simulation)).toEqual([
    { word: 'foundKey', player: 0 },
    { word: 'foundKey', player: 1 },
    { word: 'foundKey' },
  ])
  expect(takePopups(simulation)).toEqual([])
  popup(simulation, 'doorOpen', { player: 2 })
  expect(takePopups(simulation)).toEqual(['doorOpen'])
  expect(takePopupDetails(simulation)).toEqual([])
})
