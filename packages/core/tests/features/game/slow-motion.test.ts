import { hostOf } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  createSimulationHost,
  createSaves,
  hashState,
  newState,
  slowMotion,
  step,
  takeSlowMotion,
} from '../../../src/index.ts'

// Step 8, criterion 6: a slow moment a game asks for. A mark in the context, like `checkpoint()`, not the state.

const none: Inputs = [{ down: [], sticks: {} }]
type Count = { n: number }
const slowing = (asks: number[] | null): Game<Count> => ({
  init: () => ({ n: 0 }),
  update(state: State<Count>, _inputs, simulation) {
    state.store.setKey('n', state.game.n + 1)
    if (asks !== null && state.tick % 5 === 4) for (const ask of asks) slowMotion(simulation, ask)
    return state
  },
})

function play(game: Game<Count>, ticks: number): { state: State<Count>; taken: number[] } {
  let state = newState(game, { players: 1, seed: 1 })
  const taken: number[] = []
  for (let n = 0; n < ticks; n += 1) {
    state = step(game, state, none)
    taken.push(takeSlowMotion(testSimulation(hostOf(state))))
  }
  return { state, taken }
}

test('the hash of a play is the same with and without the calls', () => {
  const plain = play(slowing(null), 30).state
  const slowed = play(slowing([0.2]), 30).state
  expect(hashState(slowed)).toBe(hashState(plain))
  expect(JSON.stringify(slowed)).toBe(JSON.stringify(plain))
})

test('takeSlowMotion gives the speed asked once, then 1', () => {
  expect(play(slowing([0.25]), 10).taken).toEqual([1, 1, 1, 1, 0.25, 1, 1, 1, 1, 0.25])
})

test('0 is held to 0.01 and 3 to 1', () => {
  expect(play(slowing([0]), 5).taken[4]).toBe(0.01)
  expect(play(slowing([3]), 5).taken[4]).toBe(1)
})

test('two calls in one step give the slower', () => {
  expect(play(slowing([0.5, 0.1, 0.8]), 5).taken[4]).toBe(0.1)
})

test('a new game clears it', () => {
  const game = slowing([0.3])
  let state = newState(game, { players: 1, seed: 1 })
  for (let n = 0; n < 5; n += 1) state = step(game, state, none)
  newState(game, { players: 1, seed: 1 }, hostOf(state))
  expect(takeSlowMotion(testSimulation(hostOf(state)))).toBe(1)
})

test('a load clears it', () => {
  const game = slowing([0.3])
  const memory = new Map<string, string>()
  const saves = createSaves(
    { get: (key) => memory.get(key) ?? null, set: (key, value) => void memory.set(key, value), remove: () => {} },
    'slow-motion-test',
    () => 1,
  )
  let state = newState(game, { players: 1, seed: 1 })
  saves.write('auto', state)
  for (let n = 0; n < 5; n += 1) state = step(game, state, none)
  expect(saves.read('auto', hostOf(state)).ok).toBe(true)
  expect(takeSlowMotion(testSimulation(hostOf(state)))).toBe(1)
})

test('each running game has its own slow moment', () => {
  const one = createSimulationHost()
  const two = createSimulationHost()
  slowMotion(testSimulation(one), 0.5)
  expect(takeSlowMotion(testSimulation(two))).toBe(1)
  expect(takeSlowMotion(testSimulation(one))).toBe(0.5)
})
