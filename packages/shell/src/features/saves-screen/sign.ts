import { atom, type ReadableAtom } from 'nanostores'
import type { Events } from '../bus/bus.ts'

/** How long the saving sign stays up after the newest save, in milliseconds (part 30: long enough to be seen). */
export const signTime = 350

/** The time the sign waits on (dependency injection): the page's own, or a test's hand-moved one. */
export type SignClock = {
  /** Runs `run` once `ms` from now; the function it gives back stops it. */
  after(ms: number, run: () => void): () => void
}

/** The page's clock. */
export const pageClock: SignClock = {
  after: (ms, run) => {
    const timer = setTimeout(run, ms)
    return () => clearTimeout(timer)
  },
}

/**
 * The saving sign (an Observer of the bus's `saved` event): true from the moment a save is written until 350 ms after
 * the newest one. A second save inside that time moves the end, so the sign never goes off and on again between them.
 * A save that failed sends no `saved`, so it shows nothing.
 */
export function createSavingSign(events: Events, clock: SignClock = pageClock): ReadableAtom<boolean> {
  const on = atom(false)
  let stop: (() => void) | undefined
  events.on('saved', () => {
    stop?.()
    on.set(true)
    stop = clock.after(signTime, () => {
      stop = undefined
      on.set(false)
    })
  })
  return on
}
