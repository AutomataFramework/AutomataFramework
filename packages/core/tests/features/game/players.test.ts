import { hostOf } from '../../../src/index.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type PlayerInput,
  createSimulationHost,
  createSaves,
  isDown,
  newState,
  playersJoined,
  playersLeft,
  set,
  step,
  takePress,
} from '../../../src/index.ts'

const idle: PlayerInput = { down: [], sticks: {} }
const away: PlayerInput = { ...idle, away: true }
const game: Game<unknown> = { init: () => ({}), update: (state) => state }

test('the input group sees the ordered players and just this tick’s changes', () => {
  const seen: number[][][] = []
  const playing: Game<unknown> = {
    ...game,
    systems: {
      input: [
        set('players', [
          (state) => {
            seen.push([
              state.players.map(({ id }) => id),
              [...playersJoined(testSimulation(hostOf(state)))],
              [...playersLeft(testSimulation(hostOf(state)))],
            ])
          },
        ]),
      ],
    },
  }
  let state = newState(playing, { players: 3, here: [0, 2], seed: 7 })
  expect(state.players).toEqual([{ id: 0 }, { id: 2 }])
  expect(playersJoined(testSimulation(hostOf(state)))).toEqual([])
  const ticks: [Inputs, number[], number[], number[]][] = [
    [[idle, away, idle], [0, 2], [], []],
    [[idle, idle, idle], [0, 1, 2], [1], []],
    [[idle, idle, idle], [0, 1, 2], [], []],
    [[idle, away, idle], [0, 2], [], [1]],
    [[idle, away], [0, 2], [], []],
    [[away, idle, away], [1], [1], [0, 2]],
    [[], [0, 1, 2], [0, 2], []],
    [[away, away, away], [], [], [0, 1, 2]],
    [[], [0, 1, 2], [0, 1, 2], []],
  ]
  for (const [inputs, here, joined, left] of ticks) {
    state = step(playing, state, inputs)
    expect(seen.at(-1)).toEqual([here, joined, left])
    expect(state.players).toEqual(here.map((id) => ({ id })))
    expect(playersJoined(testSimulation(hostOf(state)))).toEqual(joined)
    expect(playersLeft(testSimulation(hostOf(state)))).toEqual(left)
  }
})

test('a restored game remembers trailing empty places and starts with no old changes', () => {
  const state = newState(game, { players: 3, here: [0], seed: 7 })
  const data = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => data.get(key) ?? null,
      set: (key, value) => void data.set(key, value),
      remove: (key) => void data.delete(key),
    },
    'players',
    () => 1,
  )
  expect(saves.write('1', state).ok).toBe(true)
  step(game, state, [away])
  expect(playersLeft(testSimulation(hostOf(state)))).toEqual([0])
  const restored = saves.read('1', hostOf(state))
  if (!restored.ok) throw new Error('Could not read the save')
  expect(restored.value.players).toEqual([{ id: 0 }])
  expect(playersLeft(testSimulation(hostOf(state)))).toEqual([])
  expect(playersJoined(testSimulation(hostOf(state)))).toEqual([])
  expect(step(game, restored.value, []).players).toEqual([{ id: 0 }, { id: 1 }, { id: 2 }])
  expect(playersJoined(testSimulation(hostOf(state)))).toEqual([1, 2])
  expect(playersJoined(testSimulation(createSimulationHost()))).toEqual([])
  newState(game, { players: 1, seed: 1 }, hostOf(state))
  expect(playersJoined(testSimulation(hostOf(state)))).toEqual([])
})

test('an empty place drops early presses before its next player joins', () => {
  const state = newState(game, { players: 2, seed: 7 })
  step(game, state, [idle, { down: ['jump'], sticks: {} }])
  step(game, state, [idle, away])
  step(game, state, [idle, { ...idle, early: { jump: 5 } }])
  expect(takePress(testSimulation(hostOf(state)), 'jump', 1)).toBe(false)
  expect(isDown(testSimulation(hostOf(state)), 'jump', 1)).toBe(false)
})

test('a game with an outcome keeps its final players', () => {
  const state = newState(game, { players: 2, seed: 7 })
  state.outcome = 'win'
  expect(step(game, state, [away, away]).players).toEqual([{ id: 0 }, { id: 1 }])
})
