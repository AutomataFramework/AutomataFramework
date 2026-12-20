import { z } from 'zod'
import type { Extension } from '@automataframework/core'
import { id, word, formatKinds, withTypes, hudSchemaWith } from '../formats/formats.ts'

const tab = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('inventory'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('equipment'), id, label: word.optional(), items: id }),
  z.strictObject({ type: z.literal('skills'), id, label: word.optional(), skills: id }),
  z.strictObject({ type: z.literal('map'), id, label: word.optional(), map: id }),
  z.strictObject({ type: z.literal('stats'), id, label: word.optional(), stats: id }),
])
export function selectSchemaWith<Tabs extends Readonly<Record<string, z.ZodType>>>(tabs: Tabs) {
  return z.strictObject({
    format: z.literal(1),
    id,
    kind: z.literal('select'),
    tabs: z.array(withTypes(tab, tabs)).min(1).max(8),
    wheel: z
      .strictObject({
        items: id,
        kinds: z.array(id).min(1).optional(),
        play: z.enum(['slow', 'hold']).optional(),
        speed: z.int().min(5).max(100).optional(),
      })
      .optional(),
  })
}
export const selectSchema = selectSchemaWith({})
export type SelectFile = z.infer<typeof selectSchema>
export function shellKindsWith(extensions: readonly Extension[]): Record<string, z.ZodType> {
  if (!extensions.length) return { ...formatKinds, select: selectSchema }
  const collect = (key: 'tabs' | 'hudItems') =>
    Object.fromEntries(extensions.flatMap((one) => Object.entries(one[key] ?? {})))
  return { ...formatKinds, hud: hudSchemaWith(collect('hudItems')), select: selectSchemaWith(collect('tabs')) }
}
export const shellKinds = shellKindsWith([])
