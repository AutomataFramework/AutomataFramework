import { z } from 'zod'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { field } from '../fields/field.ts'
import { kind } from '../kinds/kind.ts'
const name = z.string().min(1)
const identity = { id: recordId, label: field(name, { label: 'Label' }) }
const amount = (label: string) => ({ label, unitless: 'A value in the scale of this quality' })
const range = z.strictObject({ ...identity, from: field(z.number(), amount('From')) })
const quality = z
  .discriminatedUnion('type', [
    z.strictObject({
      ...identity,
      type: field(z.literal('flag'), { label: 'Type' }),
      start: field(z.boolean(), { label: 'Starts on' }),
    }),
    z.strictObject({
      ...identity,
      type: field(z.literal('number'), { label: 'Type' }),
      start: field(z.number(), amount('Start')),
      least: field(z.number().optional(), amount('Least')),
      most: field(z.number().optional(), amount('Most')),
      names: z.array(range).superRefine(uniqueIds).optional(),
    }),
  ])
  .superRefine((row, check) => {
    if (row.type !== 'number') return
    if (row.start < (row.least ?? -Infinity) || row.start > (row.most ?? Infinity))
      check.addIssue({ code: 'custom', path: ['start'], message: 'must be between least and most' })
    for (const [index, entry] of (row.names ?? []).entries())
      if (index && entry.from <= row.names![index - 1]!.from)
        check.addIssue({
          code: 'custom',
          path: ['names', index, 'from'],
          message: 'must increase from one range to the next',
        })
  })
/** Validates world flags and numeric qualities with unique IDs. */
export const worldStateSchema = z.strictObject({
  ...envelope('worldState', 1, name),
  qualities: z.array(quality).superRefine(uniqueIds),
})
/** Defines world values available to rules. */
export type WorldStateFile = z.infer<typeof worldStateSchema>
/** Registers the world state content format. */
export const worldStateKind = kind({
  name: 'worldState',
  format: 1,
  path: 'content/{id}.json',
  schema: worldStateSchema,
})
