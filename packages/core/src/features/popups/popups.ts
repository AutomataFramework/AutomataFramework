const limit = 16
const queue: string[] = []

/**
 * Asks the shell to show a short pop-up message: `word` is a message name in the game's `messages/`. A game's `update`
 * calls this; it only writes a line in a list (Event Queue), so a replay or a run in Node shows nothing.
 */
export function popup(word: string): void {
  if (queue.includes(word)) return
  queue.push(word)
  if (queue.length > limit) queue.shift()
}

/** Hands over the pop-ups asked for since the last call, and forgets them. */
export function takePopups(): string[] {
  return queue.splice(0)
}
