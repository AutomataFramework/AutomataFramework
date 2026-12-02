import { type Context, context } from '../context/context.ts'
import { storeOf } from './store.ts'

/** One key of the game state that changed: the tick it changed on, and its value before and after. */
export type Change = {
  tick: number
  key: string
  before: unknown
  after: unknown
}

/**
 * Keeps the last `keep` changes to the game state (`state.game`), newest first, for the `?debug` window (Observer on
 * the game's store). A whole new value, from a load or a game's `{ ...state }` copy, is split into the keys that
 * differ, so writing the same value again is no change.
 */
export function recordChanges(tick: () => number, keep = 20, own: Context = context()): () => Change[] {
  const changes: Change[] = []
  storeOf(own).listen((after, before = {}) => {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue
      changes.unshift({
        tick: tick(),
        key,
        before: before[key],
        after: after[key],
      })
    }
    changes.length = Math.min(changes.length, keep)
  })
  return () => changes
}
