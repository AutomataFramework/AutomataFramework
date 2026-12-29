import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { kind, type ContentKind } from '../kinds/kind.ts'

const share = z.number().min(0).max(1)
const ticks = field(z.int().positive(), { label: 'Duration', unit: 'tick' })
const strength = field(share, { label: 'Strength', unitless: 'From zero to one' })
const name = z.string().min(1)
const entry = z.strictObject({
  id: recordId,
  event: field(name, { label: 'Event' }),
  fromStrength: strength.optional(),
  scaleByStrength: field(z.boolean().optional(), { label: 'Scale by strength' }),
  sound: z
    .strictObject({
      id: field(name, { label: 'Sound' }),
      gain: field(z.number().nonnegative().optional(), { label: 'Gain', unitless: 'Volume multiplier' }),
      pitch: field(z.number().positive().optional(), { label: 'Pitch', unitless: 'Playback rate' }),
      pitchSpread: field(share.max(0.5).optional(), { label: 'Pitch spread', unitless: 'Fraction of pitch' }),
    })
    .optional(),
  particles: field(name.optional(), { label: 'Emitter' }),
  camera: z
    .strictObject({
      trauma: strength.optional(),
      kickPercent: field(z.number().min(0).max(100).optional(), { label: 'Kick', unit: 'percent' }),
    })
    .optional(),
  hitstopTicks: ticks.optional(),
  slowMotion: z
    .strictObject({ scale: field(share.min(0.01), { label: 'Speed', unitless: 'Fraction of normal speed' }), ticks })
    .optional(),
  flash: z.strictObject({ strength }).optional(),
  squash: z.strictObject({ amount: strength, ticks }).optional(),
  haptics: z
    .strictObject({
      strength,
      minimumStrength: field(share.optional(), { label: 'Minimum vibration', unitless: 'Fraction of full vibration' }),
      milliseconds: field(z.int().positive().max(1000), { label: 'Vibration', unit: 'millisecond' }),
      phone: field(z.boolean().optional(), { label: 'Vibrate phone' }),
    })
    .optional(),
})
const schema = z.strictObject({
  ...envelope('feel', 1, name),
  entries: z.array(entry).superRefine(uniqueIds),
})

/** Configures feedback for one event. */
export type FeelEntry = z.infer<typeof entry>
/** Maps events to game feedback settings. */
export type FeelTable = { format: 1; id: string; kind: 'feel'; entries: readonly FeelEntry[] }

/** Validates feedback table content. */
export const feel: ContentKind<FeelTable> = kind({
  name: 'feel',
  format: 1,
  path: 'config/feel.json',
  schema,
  moreReferences({ entries }) {
    return entries.flatMap(({ sound, particles }, index) => [
      ...(sound ? [{ kind: 'sound', id: sound.id, path: ['entries', index, 'sound', 'id'] }] : []),
      ...(particles ? [{ kind: 'emitter', id: particles, path: ['entries', index, 'particles'] }] : []),
    ])
  },
})
