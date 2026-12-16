import type { ReadableAtom } from 'nanostores'
import { guessNext } from './guess.ts'

type Listen = (listener: () => void) => () => void

/**
 * The browser's quiet time after the next frame, or a short timer where there is none (Safari). After a frame, so the
 * menu's own game is drawn again (after a resize, say) before a pick is made ready and drawing waits. A busy device
 * may have no quiet time at all while it draws a whole screen: after half a second the pick is made anyway.
 */
const quietTime = (run: () => void): void =>
  void requestAnimationFrame(() =>
    globalThis.requestIdleCallback
      ? globalThis.requestIdleCallback(() => run(), { timeout: 500 })
      : setTimeout(run, 50),
  )

/**
 * Makes the menu's likely pick ready before its press (9-p b, Prototype: the state is made once and handed over),
 * once, in the browser's quiet time, with no sign, bar or wait. A change to what it was made from (the saves, a
 * setting, the language, the game's size) drops it and makes it fresh. The session refuses once play has begun.
 */
export function preparePick(options: {
  hasSave: ReadableAtom<boolean>
  prepare(pick: 'continue' | 'new-game'): Promise<void>
  drop(): void
  changes: Listen[]
  idle?: (run: () => void) => void
}): void {
  const idle = options.idle ?? quietTime
  let due = false
  const schedule = (): void => {
    if (due) return
    due = true
    idle(() => {
      due = false
      void options.prepare(guessNext(options.hasSave.get()))
    })
  }
  const changed = (): void => {
    options.drop()
    schedule()
  }
  for (const listen of [options.hasSave.listen, ...options.changes]) listen(changed)
  schedule()
}
