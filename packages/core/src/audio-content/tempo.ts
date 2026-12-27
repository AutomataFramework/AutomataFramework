import { z } from 'zod'
import { field } from '../fields/field.ts'
import { recordId, uniqueIds } from '../fields/shapes.ts'

/** Validates musical timing settings. */
export const musicTempo = z.strictObject({
  beatsPerMinute: field(z.number().positive(), { label: 'Tempo', unitless: 'Beats per minute' }),
  beatsPerBar: field(z.int().positive(), { label: 'Beats per bar', unitless: 'Number of beats in each bar' }),
})
const transition = z.strictObject({
  id: recordId,
  from: field(z.string().min(1), { label: 'From clip or *' }),
  to: field(z.string().min(1), { label: 'To clip' }),
  at: field(z.enum(['now', 'beat', 'bar', 'end']), { label: 'Start change' }),
  fadeBeats: field(z.number().nonnegative().optional(), { label: 'Crossfade', unitless: 'Length in beats' }),
  stinger: field(z.string().min(1).optional(), { label: 'Stinger', reference: 'sound' }),
})
/** Sets the beats per minute and beats per bar for a track. */
export type MusicTempo = z.infer<typeof musicTempo>
/** Specifies how playback changes between clips. */
export type MusicTransition = z.infer<typeof transition>
/** Validates music transition rules. */
export const musicTransitions = z.array(transition).superRefine(uniqueIds)

/**
 * Reports invalid clip references and transition timing.
 * @param clips - Available clip IDs.
 * @param rows - Transition rules to check.
 * @param tempo - Track timing if specified.
 * @param context - Receives validation issues.
 */
export function checkTransitions(
  clips: readonly { id: string }[],
  rows: readonly MusicTransition[],
  tempo: MusicTempo | undefined,
  context: z.RefinementCtx,
) {
  const ids = new Set(clips.map((clip) => clip.id))
  for (const [index, row] of rows.entries()) {
    for (const key of ['from', 'to'] as const) {
      if (key === 'from' && row.from === '*') continue
      if (!ids.has(row[key]))
        context.addIssue({
          code: 'custom',
          path: ['transitions', index, key],
          message: 'Unknown clip or music state "' + row[key] + '".',
        })
    }
    if (!tempo && (row.at === 'beat' || row.at === 'bar' || row.fadeBeats !== undefined))
      context.addIssue({
        code: 'custom',
        path: ['transitions', index],
        message: 'Give the music a tempo to use beats or bars.',
      })
  }
}
