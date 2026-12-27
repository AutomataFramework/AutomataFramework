import { z } from 'zod'
import {
  checkTransitions,
  musicTempo,
  musicTransitions,
  type MusicTransition,
  envelope,
  field,
  kind,
  recordId,
  uniqueIds,
} from '@automataframework/core'

const name = z.string().min(1)
const seconds = z.number().nonnegative()
const fadeSeconds = field(seconds.optional(), { label: 'Crossfade', unit: 'second' })
const bound = (label: string) => field(z.number().optional(), { label, unitless: 'Value of the layer quality' })
const layer = z.strictObject({
  id: recordId,
  sound: field(name, { label: 'Sound' }),
  quality: field(name.optional(), { label: 'Quality' }),
  from: bound('Silent at'),
  to: bound('Full volume at'),
})
const state = z.strictObject({
  id: recordId,
  fadeSeconds,
  layers: z.array(layer).min(1).superRefine(uniqueIds),
})
/** Validates music states and transitions. */
export const musicSchema = z
  .strictObject({
    ...envelope('music', 1, name),
    fadeSeconds: field(seconds.default(1.5), { label: 'Default crossfade', unit: 'second' }),
    tempo: musicTempo.optional(),
    states: z.array(state).min(1).superRefine(uniqueIds),
    transitions: musicTransitions.optional(),
  })
  .superRefine((score, context) => checkTransitions(score.states, score.transitions ?? [], score.tempo, context))
/** Defines music states available to the director. */
export type MusicFile = Omit<z.input<typeof musicSchema>, 'transitions'> & {
  transitions?: readonly MusicTransition[] | undefined
}
/** Registers music definitions as content. */
export const musicKind = kind({ name: 'music', format: 1, path: 'content/{id}.json', schema: musicSchema })
/** Validates a music state request and its fade options. */
export const musicParams = z.strictObject({
  state: field(name, { label: 'Music state' }),
  fadeSeconds,
  resume: field(z.boolean().optional(), { label: 'Resume from last position' }),
})
