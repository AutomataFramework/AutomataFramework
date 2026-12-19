import { clamp } from '../maths/numbers.ts'
import { z } from 'zod'
import { type RuleMemory, addItem, removeItem, itemCountOf } from '../rules/memory.ts'

const identifier = z.string().min(1)
const labels = z.array(z.strictObject({ id: identifier, label: identifier }))
export const itemsSchema = z.strictObject({
  format: z.literal(1),
  id: identifier,
  kind: z.literal('items'),
  kinds: labels,
  slots: labels.optional(),
  stats: labels.optional(),
  items: z.array(
    z.strictObject({
      id: identifier,
      name: identifier,
      icon: identifier,
      kind: identifier,
      stack: z.int().positive(),
      says: identifier.optional(),
      slot: identifier.optional(),
      stats: z.record(identifier, z.number()).optional(),
      use: z.strictObject({ spends: z.boolean().optional() }).optional(),
    }),
  ),
})
export type ItemsFile = z.infer<typeof itemsSchema>
export type Item = ItemsFile['items'][number]
export const itemOf = (file: ItemsFile, id: string): Item | undefined => file.items.find((item) => item.id === id)

export function giveItem(file: ItemsFile, memory: RuleMemory, id: string, count = 1): number {
  const item = itemOf(file, id)
  if (!item || !Number.isSafeInteger(count) || count <= 0) return 0
  const added = clamp(item.stack - itemCountOf(memory, id), 0, count)
  if (added) addItem(memory, id, added)
  return added
}

export function takeItem(file: ItemsFile, memory: RuleMemory, id: string, count = 1): boolean {
  if (!itemOf(file, id) || !Number.isSafeInteger(count) || count <= 0 || itemCountOf(memory, id) < count) return false
  removeItem(memory, id, count)
  return true
}
