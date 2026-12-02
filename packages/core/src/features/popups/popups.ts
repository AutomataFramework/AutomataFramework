import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

const key = Symbol('popups')
const popups = (own: Context) => partOf(key, () => boundedQueue<string>(16), own)

/**
 * Asks the shell to show a short pop-up message: `word` is a message name in the game's `messages/`. A game's `update`
 * calls this; it only writes a line in its context's list (Event Queue), so a replay or a run in Node shows nothing.
 */
export function popup(word: string): void {
  const own = popups(context())
  if (!own.includes(word)) own.push(word)
}

/** Hands over the pop-ups `own` asked for since the last call, and forgets them. */
export function takePopups(own: Context = context()): string[] {
  return popups(own).take()
}
