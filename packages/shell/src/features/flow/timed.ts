import { atom } from 'nanostores'
import { type Clock, pageClock } from '../notices/clock.ts'

/**
 * The waits of the screen showing now (State: a timed state). `after` sends its timeout; `skipAfter` holds every
 * skip until then, and `canSkip` (Observer) tells the splash's words and the controls strip when it may be skipped.
 */
export function createTimedScreen(clock: Clock = pageClock) {
  const canSkip = atom(true)
  let cancels: (() => void)[] = []
  const stop = (): void => {
    for (const cancel of cancels) cancel()
    cancels = []
    canSkip.set(true)
  }
  return {
    canSkip,
    start(place: { after?: number | undefined; skipAfter?: number | undefined }, timeout: () => void): void {
      stop()
      if (place.skipAfter !== undefined) {
        canSkip.set(false)
        cancels.push(clock.wait(place.skipAfter, () => canSkip.set(true)))
      }
      if (place.after !== undefined) cancels.push(clock.wait(place.after, timeout))
    },
    stop,
  }
}

/**
 * Whether a screen takes the focus: always after a key or a pad, and also when it opened by itself on time on a
 * device that is not a touch screen, so Enter works there at once; a finger never needs the focus.
 */
export const takesFocus = (now: { keyboard: boolean; byTime: boolean; touchScreen: boolean }): boolean =>
  now.keyboard || (now.byTime && !now.touchScreen)
