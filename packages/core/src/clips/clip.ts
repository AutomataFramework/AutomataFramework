import { z } from 'zod'
import { field } from '../fields/field.ts'
import { envelope, recordId, uniqueIds } from '../fields/shapes.ts'
import { kind } from '../kinds/kind.ts'
import { eases, type EaseName } from '../numbers/eases.ts'

const name = z.string().min(1)
const frame = z.strictObject({
  id: recordId,
  picture: field(name, { label: 'Picture', control: 'asset' }),
  ticks: field(z.int().positive(), { label: 'Duration', unit: 'tick' }),
})
const marker = z.strictObject({
  id: recordId,
  frame: field(name, { label: 'Frame' }),
  name: field(name, { label: 'Name' }),
  data: z.json().optional(),
})
const key = z.strictObject({
  id: recordId,
  at: field(z.int().nonnegative(), { label: 'Time', unit: 'tick' }),
  value: field(z.number(), { label: 'Value', unitless: 'Defined by the target field' }),
  ease: field(z.enum([...(Object.keys(eases) as EaseName[]), 'step'] as const).optional(), { label: 'Ease' }),
})
const targetField = field(name, { label: 'Field' })
const track = z.strictObject({
  id: recordId,
  target: z.union([
    z.strictObject({ trait: field(name, { label: 'Trait' }), field: targetField }),
    z.strictObject({ object: field(name, { label: 'Object' }), field: targetField }),
  ]),
  keys: z
    .array(key)
    .min(1)
    .superRefine(uniqueIds)
    .refine(
      (keys) => keys.every(({ at }, index) => !index || at > keys[index - 1]!.at),
      'Put keys in increasing tick order.',
    )
    .readonly(),
})
const schema = z
  .strictObject({
    ...envelope('clip2D', 1, z.string().regex(/^[a-z][a-z0-9-]*$/)),
    frames: z.array(frame).min(1).superRefine(uniqueIds).readonly(),
    loop: field(z.boolean(), { label: 'Loop' }),
    markers: z.array(marker).superRefine(uniqueIds).readonly(),
    propertyTracks: z.array(track).superRefine(uniqueIds).readonly().optional(),
  })
  .superRefine(({ frames, markers }, context) => {
    const ids = new Set(frames.map((item) => item.id))
    markers.forEach((item, index) => {
      if (!ids.has(item.frame))
        context.addIssue({ code: 'custom', path: ['markers', index, 'frame'], message: 'Choose a frame in this clip.' })
    })
  })

/** Describes a sequence of pictures and timed markers. */
export type Clip2D = z.infer<typeof schema>
/** Validates 2D animation clips. */
export const clip2D = kind<Clip2D>({ name: 'clip2D', format: 1, path: 'content/{id}.json', schema })
