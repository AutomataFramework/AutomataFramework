const limit = 64
const queue: number[] = []

/**
 * Asks the phone to buzz for `ms` milliseconds (1 to 1000). A game's `update` calls this; it only writes a line in a list
 * (Event Queue). The shell buzzes where the device can and the player has Buzz on; in Node nothing does. A buzz of 0 or
 * less is no buzz at all.
 */
export function buzz(ms: number): void {
  if (!(ms > 0)) return
  queue.push(Math.min(1000, Math.max(1, Math.round(ms))))
  if (queue.length > limit) queue.shift()
}

/** Hands over the buzzes asked for since the last call, and forgets them. */
export function takeBuzzes(): number[] {
  return queue.splice(0)
}
