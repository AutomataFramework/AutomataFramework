// A tap on the bar is the same two controls a key or a pad gives (step 10a, criterion 10a): `next` presses until the
// tapped hint is lit, then `use`, held while the finger is down. The game never knows a tap from a key, and a play
// recorded by touch replays anywhere. Pure: the bar calls `tapStep` once a frame with the game's newest list.
import type { Hint } from '@automataframework/core'

/** One hint, by what makes it that hint for the game: its label, its thing and where it is. */
export const hintKey = (one: Hint): string => `${one.label}|${one.thing ?? ''}|${one.at.x},${one.at.y}`

/**
 * A tap being carried out: the hint it aims at, whether `use` follows once it is lit (not for a thing's ring or
 * "..."), how many `next` presses it has sent, the tick before which it waits for its last press to go down and up,
 * whether the finger is still down, and whether `use` is held now.
 */
export type Tap = { target: string; use: boolean; presses: number; waitUntil: number; finger: boolean; using: boolean }

/**
 * What to send before the next tick: `next` for one tick (down, then up), `use` held down, `use` let go, `use` for
 * one tick, or nothing.
 */
export type Press = 'next' | 'use-down' | 'use-up' | 'use-once' | 'none'

/** A tap aimed at `target`; `use` once it is lit. */
export const tapOn = (target: Hint, use: boolean): Tap => ({
  target: hintKey(target),
  use,
  presses: 0,
  waitUntil: 0,
  finger: true,
  using: false,
})

/**
 * One frame of a tap at game tick `tick`, with the newest list the game handed over. Gives the tap as it goes on
 * (undefined once it is done) and what to press. It never counts ahead: after each press it reads the list again, so
 * a list that changes mid-tap (the player walked) ends it, and `use` lands only on the hint the player tapped.
 */
export function tapStep(tap: Tap, tick: number, list: Hint[]): { tap: Tap | undefined; press: Press } {
  if (tap.using) return tap.finger ? { tap, press: 'none' } : { tap: undefined, press: 'use-up' }
  if (tick < tap.waitUntil) return { tap, press: 'none' }
  const aimed = list.find((one) => hintKey(one) === tap.target)
  if (!aimed) return { tap: undefined, press: 'none' }
  if (aimed.lit) {
    if (!tap.use) return { tap: undefined, press: 'none' }
    return tap.finger ? { tap: { ...tap, using: true }, press: 'use-down' } : { tap: undefined, press: 'use-once' }
  }
  if (tap.presses >= list.length) return { tap: undefined, press: 'none' }
  // The press goes down on the next tick and up on the one after: only then is the list read again.
  return { tap: { ...tap, presses: tap.presses + 1, waitUntil: tick + 2 }, press: 'next' }
}

/** Sends `press` through the input a key goes through (`touch` is the on-screen controls' own call). */
export function send(press: Press, touch: (action: string, value: boolean) => void): void {
  if (press === 'next' || press === 'use-once') {
    // Down and up at once: the reader keeps the press for the next tick, so it is down for exactly one tick.
    const action = press === 'next' ? 'next' : 'use'
    touch(action, true)
    touch(action, false)
  } else if (press === 'use-down') touch('use', true)
  else if (press === 'use-up') touch('use', false)
}
