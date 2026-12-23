import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  checkpoint,
  hostOf,
  createSimulationHost,
  createSaves,
  hashState,
  newState,
  recordPlay,
  replayPlay,
  step,
  takeCheckpoint,
} from '../../../src/index.ts'

// Step 5, criterion 13b (D7): a game says when it has reached something worth keeping; the session autosaves then.

type Stars = { stars: number }
/** Collects a star every `every` ticks; with `marks` on, it calls `checkpoint()` each time (twice, to show many calls are one mark). */
const collector = (marks: boolean, every = 4): Game<Stars> => ({
  init: () => ({ stars: 0 }),
  update(state: State<Stars>, _inputs, simulation) {
    if (state.tick % every === every - 1) {
      state.store.setKey('stars', state.game.stars + 1)
      if (marks) {
        checkpoint(simulation)
        checkpoint(simulation)
      }
    }
    return state
  },
})
const none: Inputs = [{ down: [], sticks: {} }]

function play(game: Game<Stars>, ticks: number): { state: State<Stars>; marked: number[] } {
  let state = newState(game, { players: 1, seed: 1 })
  const marked: number[] = []
  for (let tick = 0; tick < ticks; tick += 1) {
    state = step(game, state, none)
    if (takeCheckpoint(testSimulation(hostOf(state)))) marked.push(tick)
  }
  return { state, marked }
}

test('checkpoint() leaves the state, its hash and its JSON alone', () => {
  const plain = play(collector(false), 20).state
  const plainHash = hashState(plain)
  const plainText = JSON.stringify(plain)
  const marking = play(collector(true), 20).state
  expect(hashState(marking)).toBe(plainHash)
  expect(JSON.stringify(marking)).toBe(plainText)
})

test('takeCheckpoint() reads the mark once: true after the step that called it, then false', () => {
  const { state, marked } = play(collector(true), 12)
  expect(marked).toEqual([3, 7, 11])
  expect(takeCheckpoint(testSimulation(hostOf(state)))).toBe(false)
})

test('a game that never calls it never marks', () => {
  expect(play(collector(false), 12).marked).toEqual([])
})

test('a mark not taken yet is gone after a new game', () => {
  const game = collector(true, 1)
  const state = newState(game, { players: 1, seed: 1 })
  step(game, state, none)
  newState(game, { players: 1, seed: 1 }, hostOf(state))
  expect(takeCheckpoint(testSimulation(hostOf(state)))).toBe(false)
})

test('a mark not taken yet is gone after a load', () => {
  const game = collector(true, 1)
  const memory = new Map<string, string>()
  const saves = createSaves(
    { get: (key) => memory.get(key) ?? null, set: (key, value) => void memory.set(key, value), remove: () => {} },
    'checkpoint-test',
    () => 1,
  )
  const state = newState(game, { players: 1, seed: 1 })
  saves.write('auto', state)
  step(game, state, none)
  expect(saves.read('auto', hostOf(state)).ok).toBe(true)
  expect(takeCheckpoint(testSimulation(hostOf(state)))).toBe(false)
})

test('each running game has its own mark', () => {
  const one = createSimulationHost()
  const two = createSimulationHost()
  checkpoint(testSimulation(one))
  expect(takeCheckpoint(testSimulation(two))).toBe(false)
  expect(takeCheckpoint(testSimulation(one))).toBe(true)
  expect(takeCheckpoint(testSimulation(one))).toBe(false)
  expect(two).not.toBe(one)
})

test('a recorded play replays to the same hash whether or not the game marks checkpoints', () => {
  // One after the other: both run in the one context a test has.
  const record = (marks: boolean) => {
    const recorder = recordPlay(collector(marks), { players: 1, seed: 2 }, { game: 'g', build: 'b' })
    for (let tick = 0; tick < 30; tick += 1) recorder.push(none)
    return recorder.finish()
  }
  const plainHash = record(false).end.hash
  const recorded = record(true)
  expect(recorded.end.hash).toBe(plainHash)
  expect(replayPlay(collector(true), recorded).same).toBe(true)
})
