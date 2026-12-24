import { z } from 'zod'
import { type ContentKind, type Extension, envelope, field } from '@automataframework/core'
import { id, formatKinds, hudKind, hudSchemaWith, optionalLabel, ownId, typed, withTypes } from './screen-schemas.ts'

const tabs = [
  z.strictObject({
    type: typed('inventory'),
    id: ownId,
    label: optionalLabel,
    items: field(id, { label: 'Item list' }),
  }),
  z.strictObject({
    type: typed('equipment'),
    id: ownId,
    label: optionalLabel,
    items: field(id, { label: 'Item list' }),
  }),
  z.strictObject({
    type: typed('skills'),
    id: ownId,
    label: optionalLabel,
    skills: field(id, { label: 'Skill list' }),
  }),
  z.strictObject({ type: typed('map'), id: ownId, label: optionalLabel, map: field(id, { label: 'Map' }) }),
  z.strictObject({ type: typed('stats'), id: ownId, label: optionalLabel, stats: field(id, { label: 'Stats' }) }),
]
export function selectSchemaWith<Added extends Readonly<Record<string, z.ZodType>>>(added: Added) {
  return z.strictObject({
    ...envelope('select', 1, id),
    tabs: z.array(withTypes(tabs, added)).min(1).max(8),
    wheel: z
      .strictObject({
        items: field(id, { label: 'Item list' }),
        kinds: field(z.array(id).min(1).optional(), { label: 'Kinds of item' }),
        play: field(z.enum(['slow', 'hold']).optional(), { label: 'Play meanwhile' }),
        speed: field(z.int().min(5).max(100).optional(), { label: 'Speed meanwhile', unit: 'percent' }),
      })
      .optional(),
  })
}
export const selectSchema = selectSchemaWith({})
export type SelectFile = z.infer<typeof selectSchema>
export function shellKindsWith(extensions: readonly Extension[]): Record<string, z.ZodType | ContentKind> {
  if (!extensions.length) return { ...formatKinds, select: selectSchema }
  const collect = (key: 'tabs' | 'hudItems') =>
    Object.fromEntries(extensions.flatMap((one) => Object.entries(one[key] ?? {})))
  return { ...formatKinds, hud: hudKind(hudSchemaWith(collect('hudItems'))), select: selectSchemaWith(collect('tabs')) }
}
export const shellKinds = shellKindsWith([])
