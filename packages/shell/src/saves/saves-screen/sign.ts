import { atom, type ReadableAtom } from 'nanostores'
import type { Events } from '../../events/bus.ts'
import { type Clock, pageClock } from '../../dialogs/clock.ts'

/** How long the saving sign stays up after the newest save, in milliseconds (part 30: long enough to be seen). */
const signTime = 350

/**
 * The saving sign (an Observer of the bus's `saved` event): true from the moment a save is written until 350 ms after
 * the newest one. A second save inside that time moves the end, so the sign never goes off and on again between them.
 * A save that failed sends no `saved`, so it shows nothing.
 */
export function createSavingSign(events: Events, clock: Clock = pageClock): ReadableAtom<boolean> {
  const on = atom(false)
  let stop: (() => void) | undefined
  events.on('saved', () => {
    stop?.()
    on.set(true)
    stop = clock.wait(signTime, () => {
      stop = undefined
      on.set(false)
    })
  })
  return on
}
