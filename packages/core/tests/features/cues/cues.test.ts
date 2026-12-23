import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { cue } from '../../../src/index.ts'
import { takeCues } from '../../../src/browser.ts'

test('a cue is only written down: the page takes it once, with its words, its sound and its side', () => {
  const simulation = testSimulation()
  takeCues(simulation)
  cue(simulation, 'starCaught')
  cue(simulation, 'danger', { sound: 'alarm', side: 'left' })
  expect(takeCues(simulation)).toEqual([
    { words: 'starCaught', sound: undefined, side: undefined },
    { words: 'danger', sound: 'alarm', side: 'left' },
  ])
  expect(takeCues(simulation)).toEqual([])
})

test('nobody taking cues (a play in Node) keeps no more than the newest 64', () => {
  const simulation = testSimulation()
  takeCues(simulation)
  for (let i = 0; i < 1000; i += 1) cue(simulation, `c${i}`)
  const kept = takeCues(simulation)
  expect(kept).toHaveLength(64)
  expect(kept.at(-1)?.words).toBe('c999')
})
