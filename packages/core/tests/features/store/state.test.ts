import { expect, test } from 'bun:test'
import {
  type Game,
  createSimulationHost,
  createSaves,
  hashState,
  newState,
  recordPlay,
  replayPlay,
  serialize,
  step,
} from '../../../src/index.ts'
import { none, right } from './plain-game.ts'

const memory = () => {
  const data = new Map<string, string>()
  return {
    data,
    get: (key: string) => data.get(key) ?? null,
    set: (key: string, value: string) => void data.set(key, value),
    remove: (key: string) => void data.delete(key),
  }
}

type Score = { score: number; lives: number }
const scoring: Game<Score> = {
  init: () => ({ score: 0, lives: 3 }),
  update(state) {
    state.game.score++
    return state
  },
}

test('C3: a changed value is in the save, comes back on load, and is in the hash', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  const before = hashState(state)
  state.game.score = 7
  expect(serialize(state).game).toEqual({ score: 7, lives: 3 })
  expect(hashState(state)).not.toBe(before)
  const saves = createSaves(memory(), 'score', () => 1)
  expect(saves.write('1', state).ok).toBe(true)
  const hash = hashState(state)
  newState(scoring, { players: 1, seed: 2 })
  const back = saves.read('1')
  if (!back.ok) throw new Error('the save did not read')
  const loaded = back.value as typeof state
  expect(loaded.game.score).toBe(7)
  expect(hashState(loaded)).toBe(hash)
  loaded.game.lives = 1
  expect(serialize(loaded).game).toEqual({ score: 7, lives: 1 })
})

test('C3: a write through a variable that keeps state.game is in the save and the hash', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  const { game } = state
  game.score = 99
  expect(serialize(state).game.score).toBe(99)
  const other = newState(scoring, { players: 1, seed: 1 })
  other.game.score = 99
  expect(hashState(state)).toBe(hashState(other))
})

test('a state is plain data apart from its world', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  expect(Object.keys(state)).toEqual(['tick', 'seed', 'players', 'outcome', 'physics', 'game'])
  expect(Object.getOwnPropertyDescriptor(state, 'game')).toHaveProperty('value', { score: 0, lives: 3 })
  expect(JSON.parse(JSON.stringify(state))).toEqual({
    tick: 0,
    seed: 1,
    players: [{ id: 0 }],
    outcome: null,
    physics: null,
    game: { score: 0, lives: 3 },
  })
})

test('step keeps the world on a state the game copied with a spread', () => {
  const copying: Game<Score> = {
    init: () => ({ score: 0, lives: 3 }),
    update: (state) => ({ ...state, game: { ...state.game, score: state.game.score + 2 } }),
  }
  const state = newState(copying, { players: 1, seed: 1 })
  const next = step(copying, state, none)
  expect(next).not.toBe(state)
  expect(next.world).toBe(state.world)
  expect(next.game.score).toBe(2)
  next.game.lives = 9
  expect(serialize(next).game).toEqual({ score: 2, lives: 9 })
  expect(step(copying, next, none).game).toEqual({ score: 4, lives: 9 })
})

test('each host keeps its own state: two games never share it, and a new game starts from init', () => {
  const one = createSimulationHost()
  const two = createSimulationHost()
  try {
    const first = newState(scoring, { players: 1, seed: 1 }, one)
    const second = newState(scoring, { players: 1, seed: 1 }, two)
    first.game.score = 10
    expect(second.game.score).toBe(0)
    expect(newState(scoring, { players: 1, seed: 2 }, one).game).toEqual({ score: 0, lives: 3 })
  } finally {
    one.destroy()
    two.destroy()
  }
})

test('a replay gives the same hash each time', () => {
  const rec = recordPlay(scoring, { players: 1, seed: 4 })
  for (let tick = 0; tick < 30; tick += 1) rec.push(tick % 2 ? right : none)
  const play = JSON.parse(JSON.stringify(rec.finish()))
  for (let time = 0; time < 3; time += 1) expect(replayPlay(scoring, play).same).toBe(true)
})
