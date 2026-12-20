import { z } from 'zod'
const identifier = z.string().min(1)
const byId = z.strictObject({ id: identifier })
const count = z.int().positive().optional().describe('a whole number of 1 or more')
const counted = byId.extend({ count })
export const actions = {
  'items.give': counted,
  'items.take': counted,
  'items.drop': counted,
  'items.use': byId,
  'equipment.equip': byId,
  'equipment.unequip': z.strictObject({ slot: identifier }),
}
