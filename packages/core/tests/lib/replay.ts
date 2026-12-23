import { expect } from 'bun:test'
import { type Game, type State, createSaves, hashState, recordPlay, replayPlay, step } from '../../src/index.ts'

export function checkReplay<GameState>(
  game: Game<GameState>,
  saveAt: number,
  end: number,
  checkLoaded: (data: GameState) => void,
  checkEffects?: (from: number, until: number) => void,
): GameState {
  const storage = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => storage.get(key) ?? null,
      set: (key, value) => storage.set(key, value),
      remove: (key) => storage.delete(key),
    },
    'town',
    () => 1,
  )
  const recording = recordPlay(game, { players: 1, seed: 27 })
  const inputs = [{ down: [], sticks: {} }]
  let savedHash = ''
  for (let tick = 0; tick < end; tick++) {
    const state = recording.push(inputs)
    checkEffects?.(tick, tick + 1)
    if (state.tick === saveAt) {
      savedHash = hashState(state)
      expect(saves.write('1', state).ok).toBe(true)
    }
  }
  const play = recording.finish()
  const slot = saves.exportSlot('1')
  storage.clear()
  const replay = replayPlay(game, play)
  checkEffects?.(0, end)
  expect(replay.same).toBe(true)
  expect(replay.state.tick).toBe(end)
  expect(saves.importInto('1', slot).ok).toBe(true)
  const loaded = saves.read('1')
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  let state = loaded.value as State<GameState>
  expect(hashState(state)).toBe(savedHash)
  checkLoaded(state.game)
  while (state.tick < end) {
    const tick = state.tick
    state = step(game, state, inputs)
    checkEffects?.(tick, tick + 1)
  }
  expect(hashState(state)).toBe(play.end.hash)
  return state.game
}
