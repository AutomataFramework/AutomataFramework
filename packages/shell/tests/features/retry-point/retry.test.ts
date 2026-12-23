import { expect, test } from 'bun:test'
import {
  type Game,
  createContext,
  provide,
  release,
  createSaves,
  newState,
  simulationOf,
  lose,
} from '@automataframework/core'
import { canAutosave } from '../../../../extensions/src/entries/levels.ts'
import { retryPoint } from '../../../src/play/retry.ts'

test('E14: Retry respects the game autosave hook and always rejects outcomes', () => {
  const own = createContext()
  try {
    provide(own, () => {
      const storage = new Map<string, string>()
      const saves = createSaves(
        {
          get: (key) => storage.get(key) ?? null,
          set: (key, value) => storage.set(key, value),
          remove: (key) => storage.delete(key),
        },
        'test',
        () => 1,
      )
      const game: Game<{ life: { health: { now: number } } }> = {
        update: (state) => state,
        init: () => ({ life: { health: { now: 3 } } }),
      }
      const state = newState(game, { players: 1, seed: 4 })
      const retry = retryPoint<typeof state.game>({ ...game, canAutosave }, own, saves)
      const write = (slot: string) => saves.write(slot, state).ok
      expect(retry.save(state, write)).toBe(true)
      expect(write('1')).toBe(true)
      retry.start('1')
      state.game.life.health.now = 0
      expect(retry.save(state, write)).toBe(false)
      const plain = retryPoint(game, own, saves)
      expect(plain.save(state, write)).toBe(true)
      plain.start('auto')
      lose(simulationOf(own)!)
      expect(plain.save(state, write)).toBe(false)
      expect(retry.read(state)?.game.life.health.now).toBe(3)
      expect(plain.read(state)?.game.life.health.now).toBe(0)
      retry.start('auto')
      expect(retry.read(state)).toBeUndefined()
    })
  } finally {
    release(own)
  }
})
