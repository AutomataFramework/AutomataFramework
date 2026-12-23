import { hostOf } from '../../../src/index.ts'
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
    state.store.setKey('score', state.game.score + 1)
    return state
  },
}

test('C3: a value changed with setKey is in the save, comes back on load, and is in the hash', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  const before = hashState(state)
  state.store.setKey('score', 7)
  expect(state.game.score).toBe(7)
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
  expect(loaded.store.get().score).toBe(7)
  expect(hashState(loaded)).toBe(hash)
  // The loaded state writes through its store as a new game does.
  loaded.store.setKey('lives', 1)
  expect(serialize(loaded).game).toEqual({ score: 7, lives: 1 })
})

test('C3: a setKey made after keeping state.game in a variable is still in the save and the hash', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  const me = state.game
  state.store.setKey('score', 99)
  expect(me.score).toBe(0)
  expect(serialize(state).game.score).toBe(99)
  const other = newState(scoring, { players: 1, seed: 1 })
  other.store.setKey('score', 99)
  expect(hashState(state)).toBe(hashState(other))
  const saves = createSaves(memory(), 'score', () => 1)
  saves.write('1', state)
  const back = saves.read('1')
  if (!back.ok) throw new Error('the save did not read')
  expect((back.value.game as Score).score).toBe(99)
})

test('the store is not in the JSON of a state; state.game is, as plain data', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  expect(Object.keys(state)).toEqual(['tick', 'seed', 'players', 'outcome', 'physics', 'game'])
  expect(JSON.parse(JSON.stringify(state))).toEqual({
    tick: 0,
    seed: 1,
    players: [{ id: 0 }],
    outcome: null,
    physics: null,
    game: { score: 0, lives: 3 },
  })
})

test('a serialized state has no store, in its type or its keys', () => {
  const saved = serialize(newState(scoring, { players: 1, seed: 1 }))
  // @ts-expect-error -- a save is plain JSON: the store stays with the running game
  expect(saved.store).toBeUndefined()
  expect(Object.keys(saved)).not.toContain('store')
})

test('a write in place still saves and hashes; a listener hears a setKey', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  const heard: number[] = []
  const stop = state.store.subscribe((value) => heard.push(value.score))
  state.game.lives = 2
  expect(serialize(state).game.lives).toBe(2)
  state.store.setKey('score', 5)
  stop()
  expect(heard).toEqual([0, 5])
})

test('step keeps the store on a state the game copied with a spread, and sets it from the copy', () => {
  const copying: Game<Score> = {
    init: () => ({ score: 0, lives: 3 }),
    update: (state) => ({ ...state, game: { ...state.game, score: state.game.score + 2 } }),
  }
  const state = newState(copying, { players: 1, seed: 1 })
  const next = step(copying, state, none)
  expect(next).not.toBe(state)
  expect(next.store).toBe(state.store)
  expect(next.store.get().score).toBe(2)
  expect(next.game.score).toBe(2)
  next.store.setKey('lives', 9)
  expect(serialize(next).game).toEqual({ score: 2, lives: 9 })
})

test('assigning state.game sets the store', () => {
  const state = newState(scoring, { players: 1, seed: 1 })
  state.game = { score: 4, lives: 4 }
  expect(state.store.get()).toEqual({ score: 4, lives: 4 })
})

test('each context keeps its own store: two games never share their state', () => {
  const one = createSimulationHost()
  const two = createSimulationHost()
  try {
    const first = newState(scoring, { players: 1, seed: 1 }, one)
    const second = newState(scoring, { players: 1, seed: 1 }, two)
    first.store.setKey('score', 10)
    expect(second.game.score).toBe(0)
    expect(first.store).not.toBe(second.store)
  } finally {
    one.destroy()
    two.destroy()
  }
})

test('a new game in the same context keeps its store, so a listener stays on it, and starts from init', () => {
  const first = newState(scoring, { players: 1, seed: 1 })
  first.store.setKey('score', 3)
  const heard: number[] = []
  const stop = first.store.subscribe((value) => heard.push(value.score))
  const second = newState(scoring, { players: 1, seed: 2 }, hostOf(first))
  stop()
  expect(second.store).toBe(first.store)
  expect(second.game).toEqual({ score: 0, lives: 3 })
  expect(heard).toEqual([3, 0])
})

test('a replay of a game that writes through its store gives the same hash each time', () => {
  const rec = recordPlay(scoring, { players: 1, seed: 4 })
  for (let tick = 0; tick < 30; tick += 1) rec.push(tick % 2 ? right : none)
  const play = JSON.parse(JSON.stringify(rec.finish()))
  for (let time = 0; time < 3; time += 1) expect(replayPlay(scoring, play).same).toBe(true)
})
