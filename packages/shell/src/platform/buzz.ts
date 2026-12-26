/**
 * True on a device that can buzz: its browser lets a page vibrate it and it is held, so its main pointer is a finger.
 * A computer's browser may have `vibrate` and do nothing with it; Safari on an iPad has none.
 */
export function deviceCanBuzz(win: Pick<Window, 'navigator' | 'matchMedia'> = window): boolean {
  return typeof win.navigator.vibrate === 'function' && win.matchMedia('(pointer: coarse)').matches
}
