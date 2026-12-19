import { z } from 'zod'
import { id, word, formatKinds } from '../formats/formats.ts'

const tab = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('inventory'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('equipment'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('skills'), id, label: word.optional(), skills: id }),
  z.strictObject({ type: z.literal('map'), id, label: word.optional(), map: id }),
  z.strictObject({ type: z.literal('stats'), id, label: word.optional(), stats: id }),
])
export const selectSchema = z.strictObject({
  format: z.literal(1),
  id,
  kind: z.literal('select'),
  tabs: z.array(tab).min(1).max(8),
  wheel: z
    .strictObject({
      items: id,
      kinds: z.array(id).min(1).optional(),
      play: z.enum(['slow', 'hold']).optional(),
      speed: z.int().min(5).max(100).optional(),
    })
    .optional(),
})

export type SelectFile = z.infer<typeof selectSchema>
export const shellKinds: Record<string, z.ZodType> = { ...formatKinds, select: selectSchema }
