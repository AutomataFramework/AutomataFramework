import { checkSound, soundSource } from './sources.ts'
import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'

const id = z.string().regex(/^[a-z][a-z0-9-]*$/)
const distance = z
  .strictObject({
    near: field(z.number().nonnegative(), { label: 'Full volume until', unit: 'metre' }),
    far: field(z.number().positive(), { label: 'Silent at', unit: 'metre' }),
  })
  .refine(({ near, far }) => near < far, { path: ['far'], message: 'Put the far distance beyond the near distance.' })
const loop = z
  .strictObject({
    start: field(z.number().nonnegative(), { label: 'Loop start', unit: 'second' }),
    end: field(z.number().positive(), { label: 'Loop end', unit: 'second' }),
  })
  .refine(({ start, end }) => start < end, { path: ['end'], message: 'End the loop after it starts.' })
const tone = z.strictObject({
  wave: field(z.enum(['sine', 'triangle', 'square', 'saw', 'noise']), { label: 'Wave' }),
  hertz: z.strictObject({
    from: field(z.number().positive(), { label: 'Start frequency', unit: 'hertz' }),
    to: field(z.number().positive(), { label: 'End frequency', unit: 'hertz' }),
  }),
  seconds: z
    .strictObject({
      attack: field(z.number().nonnegative(), { label: 'Attack', unit: 'second' }),
      hold: field(z.number().nonnegative(), { label: 'Hold', unit: 'second' }),
      release: field(z.number().nonnegative(), { label: 'Release', unit: 'second' }),
    })
    .refine(({ attack, hold, release }) => attack + hold + release > 0, { message: 'Give the voice a duration.' }),
  seed: field(z.int().optional(), { label: 'Noise seed', unitless: 'Initial state for the noise generator' }),
})

const layer = tone.partial({ hertz: true, seconds: true }).extend({
  id: recordId,
  delay: field(z.number().nonnegative().optional(), { label: 'Delay', unit: 'second' }),
  gain: field(z.number().nonnegative().optional(), { label: 'Layer gain', unitless: 'Multiplier of the voice gain' }),
})
const soundVoice = tone.extend({ layers: z.array(layer).max(4).superRefine(uniqueIds).optional() })

/** Extra layers inherit the main sweep and envelope unless they specify their own. */
export type SoundVoice = z.infer<typeof soundVoice>

const mouthShape = z.enum(['rest', 'closed', 'narrow', 'open', 'wide', 'round', 'teeth', 'tongue'])
/** Names a mouth pose for a speech cue. */
export type MouthShape = z.infer<typeof mouthShape>
const cue = z.strictObject({
  tick: field(z.int().nonnegative(), { label: 'Time', unit: 'tick' }),
  shape: field(mouthShape, { label: 'Shape' }),
})
const schema = z
  .strictObject({
    ...envelope('sound', 1, id),
    file: field(id.optional(), { label: 'Audio file', control: 'asset', reference: 'sound' }),
    voice: soundVoice.optional(),
    source: soundSource.optional(),
    gain: field(z.number().nonnegative().optional(), { label: 'Gain', unitless: 'Multiplier of the recorded volume' }),
    pitchSpread: field(z.number().nonnegative().max(0.5).optional(), { label: 'Pitch spread', unit: 'share' }),
    gainSpread: field(z.number().nonnegative().max(1).optional(), { label: 'Gain spread', unit: 'share' }),
    distance: distance.optional(),
    bus: field(id.optional(), { label: 'Audio bus' }),
    loop: loop.optional(),
    mouth: field(z.array(cue).optional(), { label: 'Mouth shapes', control: 'curve' }),
  })
  .refine(({ file, voice, source }) => [file, voice, source].filter(Boolean).length === 1, {
    path: ['file'],
    message: 'Choose exactly one audio file, voice or source.',
  })

/** Describes a playable sound resource. */
export type SoundFile = z.infer<typeof schema>
/** Validates sound content files. */
export const sound = kind<SoundFile>({ name: 'sound', format: 1, path: 'content/{id}.json', schema, check: checkSound })
