import { type Context, context } from '../world/context.ts'
import { storeOf } from '../world/store.ts'

/**
 * One key of the game state that changed: the tick it last changed on, its value before and after, and how many
 * changes in a row it holds.
 */
export type Change = {
  tick: number
  key: string
  before: unknown
  after: unknown
  count: number
}

/** A copy of a value, so a later change in place does not rewrite what was kept; a value that cannot be copied is kept as it is. */
function copyOf(value: unknown): unknown {
  try {
    return structuredClone(value)
  } catch {
    return value
  }
}

/**
 * Keeps the last `keep` changes to the game state (`state.game`), newest first, for the `?debug` window (Observer on
 * the game's store). A whole new value, from a load or a game's `{ ...state }` copy, is split into the keys that
 * differ, so writing the same value again is no change. Changes in a row to the same key fold into one row with a
 * count, so a key that changes every tick never pushes the other changes out.
 */
export function recordChanges(tick: () => number, keep = 20, own: Context = context()): () => Change[] {
  const changes: Change[] = []
  storeOf(own).listen((after, before = {}) => {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue
      const newest = changes[0]
      if (newest?.key === key) {
        newest.tick = tick()
        newest.after = copyOf(after[key])
        newest.count += 1
        continue
      }
      changes.unshift({ tick: tick(), key, before: copyOf(before[key]), after: copyOf(after[key]), count: 1 })
    }
    changes.length = Math.min(changes.length, keep)
  })
  return () => changes
}
