/** Which side of the player a cue comes from, so it can be shown and heard there. */
export type CueSide = 'left' | 'right'
export type Cue = { words: string; sound: string | undefined; side: CueSide | undefined }

const limit = 64
const queue: Cue[] = []

/**
 * Tells the player something happened that they must not miss (a star caught, danger near), so it is both seen and
 * heard. `words` is the name of a message, as on the screens. A game's `update` calls this; it only writes a line in
 * a list (Event Queue). The shell shows the words when "Show sounds as words" is on, and plays a short sound when
 * "Sound cues" is on. In Node nobody takes the list, so it keeps no more than the newest 64.
 */
export function cue(words: string, options: { sound?: string; side?: CueSide } = {}): void {
  queue.push({ words, sound: options.sound, side: options.side })
  if (queue.length > limit) queue.shift()
}

/** Hands over the cues since the last call, and forgets them. */
export function takeCues(): Cue[] {
  return queue.splice(0)
}
