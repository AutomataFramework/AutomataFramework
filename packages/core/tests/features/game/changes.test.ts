import { simulationOf } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import { createSimulationHost, newState, recordChanges, set, step, timed, timeSystems } from '../../../src/index.ts'
import type { Game, Inputs } from '../../../src/index.ts'

const none: Inputs = [{ down: [], sticks: {} }]
type Counting = { score: number; phase: string; bag: string[] }

// Each tick adds a point; every third tick the phase flips and the bag grows, so some ticks change more than one key.
const counting: Game<Counting> = {
  init: () => ({ score: 0, phase: 'calm', bag: [] }),
  update: (state) => state,
  systems: {
    update: [
      set<Counting>('count', [
        (state) => {
          state.game.score = state.game.score + 1
          if (state.game.score % 3 === 0) {
            state.game.phase = state.game.phase === 'calm' ? 'busy' : 'calm'
            state.game.bag = [...state.game.bag, `gem ${state.game.score}`]
          }
        },
      ]),
    ],
  },
}

test('each changed key of the game state is kept with its tick, its value before and after, newest first', () => {
  const own = createSimulationHost()
  const state = newState(counting, { players: 1, seed: 1 }, own)
  const changes = recordChanges(own)
  for (let tick = 0; tick < 3; tick += 1) step(counting, state, none)
  expect(changes()).toEqual([
    { tick: 2, key: 'bag', before: [], after: ['gem 3'], count: 1 },
    { tick: 2, key: 'phase', before: 'calm', after: 'busy', count: 1 },
    { tick: 2, key: 'score', before: 2, after: 3, count: 1 },
    { tick: 1, key: 'score', before: 1, after: 2, count: 1 },
    { tick: 0, key: 'score', before: 0, after: 1, count: 1 },
  ])
})

test('the debug window keeps a selected counter across ticks that also change another key', () => {
  const own = createSimulationHost()
  const state = newState(counting, { players: 1, seed: 1 }, own)
  const changes = recordChanges(own, 20, true)
  step(counting, state, none)
  const selected = changes()[0]
  for (let tick = 1; tick < 6; tick++) step(counting, state, none)
  expect(changes()[0]).toBe(selected)
  expect(selected).toEqual({ tick: 5, key: 'score', before: 0, after: 6, count: 6 })
  expect(changes().filter((change) => change.key === 'score')).toHaveLength(1)
})

test('folded, a key that changes every tick stays one row, so it never pushes the other changes out', () => {
  const own = createSimulationHost()
  const state = newState(counting, { players: 1, seed: 1 }, own)
  const changes = recordChanges(own, 3, true)
  for (let tick = 0; tick < 100; tick += 1) step(counting, state, none)
  const counts = Object.fromEntries(changes().map((change) => [change.key, change.count]))
  expect(counts).toMatchObject({ score: 100, phase: 1, bag: 1 })
})

test('a row keeps a copy of each value, so a later change in place does not rewrite it', () => {
  const own = createSimulationHost()
  const state = newState(counting, { players: 1, seed: 1 }, own)
  const changes = recordChanges(own)
  for (let tick = 0; tick < 3; tick += 1) step(counting, state, none)
  state.game.bag.push('gem 4')
  expect(changes()[0]?.after).toEqual(['gem 3'])
})

test('only the last 20 are kept', () => {
  const own = createSimulationHost()
  const state = newState(counting, { players: 1, seed: 1 }, own)
  const changes = recordChanges(own)
  for (let tick = 0; tick < 30; tick += 1) step(counting, state, none)
  expect(changes()).toHaveLength(20)
  expect(changes()[0]).toMatchObject({ tick: 29, key: 'bag' })
  expect(changes()[0]?.after).toHaveLength(10)
})

test('a named timer keeps how long its part took, only while ?debug has given a clock', () => {
  const own = createSimulationHost()
  newState(counting, { players: 1, seed: 1 }, own)
  const simulation = simulationOf(own)!
  expect(timed(simulation, 'find a path', () => 7)).toBe(7)
  let now = 0
  const times = timeSystems(() => (now += 4), own)
  expect(times().named.size).toBe(0)
  expect(timed(simulation, 'find a path', () => 'route')).toBe('route')
  expect([...times().named]).toEqual([['find a path', 4]])
})
