import { clamp } from '../maths/numbers.ts'
import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

const key = Symbol('buzzes')
const buzzes = (own: Context) => partOf(key, () => boundedQueue<number>(64), own)

/**
 * Asks the phone to buzz for `ms` milliseconds (1 to 1000). A game's `update` calls this; it only writes a line in its
 * context's list (Event Queue). The shell buzzes where the device can and the player has Buzz on; in Node nothing does.
 * A buzz of 0 or less is no buzz at all.
 */
export function buzz(ms: number): void {
  if (!(ms > 0)) return
  buzzes(context()).push(clamp(Math.round(ms), 1, 1000))
}

/** Hands over the buzzes `own` asked for since the last call, and forgets them. */
export function takeBuzzes(own: Context = context()): number[] {
  return buzzes(own).take()
}
