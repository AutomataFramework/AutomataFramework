import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope } from '../fields/shapes.ts'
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
const schema = z.strictObject({
  ...envelope('sound', 1, id),
  file: field(id, { label: 'Audio file', control: 'asset', reference: 'sound' }),
  gain: field(z.number().nonnegative().optional(), { label: 'Gain', unitless: 'Multiplier of the recorded volume' }),
  pitchSpread: field(z.number().nonnegative().max(0.5).optional(), { label: 'Pitch spread', unit: 'share' }),
  distance: distance.optional(),
  bus: field(id.optional(), { label: 'Audio bus' }),
  loop: loop.optional(),
})

export type SoundFile = z.infer<typeof schema>
export const sound = kind({ name: 'sound', format: 1, path: 'content/{id}.json', schema })
