import type { Simulation } from '../engine/types.ts'
import { request } from '../events/effects.ts'
import { takeEffects } from '../simulation/run.ts'

/** Which side of the player a cue comes from, so it can be shown and heard there. */
export type CueSide = 'left' | 'right'
/** Pairs a message with optional sound and directional information. */
export type Cue = { words: string; sound: string | undefined; side: CueSide | undefined }

const cues = request<Cue>('cues', 64)

/**
 * Tells the player something happened that they must not miss (a star caught, danger near), so it is both seen and
 * heard. `words` is the name of a message, as on the screens. A game's `update` calls this; it only writes a line in
 * its simulation's queue (Event Queue). The shell shows the words when "Show sounds as words" is on, and plays a short
 * sound when "Sound cues" is on. In Node nobody takes the list, so it keeps no more than the newest 64.
 * @param simulation - Simulation issuing the cue.
 * @param words - Message to present.
 * @param options - Presentation settings.
 */
export function cue(simulation: Simulation, words: string, options: { sound?: string; side?: CueSide } = {}): void {
  simulation.emit(cues, { words, sound: options.sound, side: options.side })
}

/**
 * Collects pending player cues.
 * @param simulation - Simulation holding the cues.
 */
export function takeCues(simulation: Simulation | undefined): Cue[] {
  return simulation ? takeEffects(simulation, cues) : []
}
