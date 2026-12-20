import { type Problem, type Result, fail, ok } from '../../lib/result.ts'
import { problem } from '../content/problems.ts'

/** Why a slot's newest save cannot be read, or that it can: one answer the card, the question and Continue all read. */
export type SlotState = 'empty' | 'reads' | 'newer' | 'damaged'
/** What the earlier save tells before it is put back: when it was made and how long was played. */
export type Earlier = { savedAt: number; tick: number; played: number; plus?: number; finished?: true }

/**
 * The save before a slot's newest (Memento): the old text, kept whole under a second key and never opened until it is
 * asked for. It is offered only when the newest is damaged, and it is always a save that read when it was kept.
 */
export function createEarlier(options: {
  /** The slot's own key; the earlier save is under it with `:before`. */
  keyOf(slot: string): string
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  stateOf(slot: string): SlotState
  /** The earlier text's details, when it still reads. */
  about(slot: string, text: string): Earlier | undefined
  cannotKeep(): Problem[]
}) {
  const beforeOf = (slot: string): string => `${options.keyOf(slot)}:before`
  const earlierText = (slot: string): string | null => {
    try {
      return options.get(beforeOf(slot))
    } catch {
      return null
    }
  }
  /** The earlier text, when the slot's newest is damaged and that text reads. */
  function offered(slot: string): { text: string; about: Earlier } | undefined {
    if (options.stateOf(slot) !== 'damaged') return undefined
    const text = earlierText(slot)
    const about = text === null ? undefined : options.about(slot, text)
    return text === null || about === undefined ? undefined : { text, about }
  }
  return {
    /** Before a write: the slot's present text goes under the second key, only when it reads. A refusal keeps the old one. */
    keep(slot: string, present: string | null, reads: boolean): void {
      if (present === null || !reads) return
      try {
        options.set(beforeOf(slot), present)
      } catch {
        // The earlier save is left as it was; the new save is still written.
      }
    },
    /** Empties the second key; a store that refuses is the caller's to say. */
    forget(slot: string): void {
      options.remove(beforeOf(slot))
    },
    earlierOf: (slot: string): Earlier | undefined => offered(slot)?.about,
    /** Puts the earlier save back over a damaged newest, and empties the second key. One plain problem, else. */
    restore(slot: string): Result<true> {
      const found = offered(slot)
      if (!found)
        return fail([
          problem(`save slot ${slot}`, 1, 'There is no earlier save to put back here.', 'Pick another save.'),
        ])
      try {
        options.set(options.keyOf(slot), found.text)
      } catch {
        return fail(options.cannotKeep())
      }
      try {
        options.remove(beforeOf(slot))
      } catch {
        // The earlier key then holds the same save as the newest, which reads: nothing is lost.
      }
      return ok(true)
    },
  }
}
