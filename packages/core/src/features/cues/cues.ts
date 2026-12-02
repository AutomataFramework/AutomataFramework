import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

/** Which side of the player a cue comes from, so it can be shown and heard there. */
export type CueSide = 'left' | 'right'
export type Cue = { words: string; sound: string | undefined; side: CueSide | undefined }

const key = Symbol('cues')
const cues = (own: Context) => partOf(key, () => boundedQueue<Cue>(64), own)

/**
 * Tells the player something happened that they must not miss (a star caught, danger near), so it is both seen and
 * heard. `words` is the name of a message, as on the screens. A game's `update` calls this; it only writes a line in
 * its context's list (Event Queue). The shell shows the words when "Show sounds as words" is on, and plays a short
 * sound when "Sound cues" is on. In Node nobody takes the list, so it keeps no more than the newest 64.
 */
export function cue(words: string, options: { sound?: string; side?: CueSide } = {}): void {
  cues(context()).push({ words, sound: options.sound, side: options.side })
}

/** Hands over the cues `own` gave since the last call, and forgets them. */
export function takeCues(own: Context = context()): Cue[] {
  return cues(own).take()
}
