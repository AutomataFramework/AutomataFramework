import { z } from 'zod'
import { distance } from '../content/say.ts'

const identifier = z.string().min(1)
const amount = z.strictObject({ amount: z.int().positive() })
const byId = z.strictObject({ id: identifier })
const count = z.int().positive().optional()
const counted = byId.extend({ count })
const slot = z.strictObject({ slot: identifier })
const purchase = z.strictObject({ shop: identifier, item: identifier, count })
const none = z.strictObject({})

/** The same checks are used by registered actions and by automata check before a game runs. */
export const frameworkActionParams = {
  'life.hurt': amount,
  'life.heal': amount,
  'life.kill': none,
  'levels.change': z.strictObject({ to: identifier, arrive: identifier }),
  'levels.checkpoint': none,
  'paths.block': z.strictObject({ id: identifier, closed: z.boolean() }),
  'goals.complete': byId,
  'items.give': counted,
  'items.take': counted,
  'items.drop': counted,
  'items.use': byId,
  'items.equip': byId,
  'items.unequip': slot,
  'equipment.equip': byId,
  'equipment.unequip': slot,
  'skills.unlock': byId,
  'shop.open': byId,
  'shop.buy': purchase,
  'shop.sell': purchase,
  'recipes.open': byId,
  'recipes.craft': z.strictObject({ recipes: identifier, recipe: identifier }),
  'signs.show': z.strictObject({ words: identifier, ticks: z.int().positive().optional() }),
}

export const reservedActionPrefixes = [
  'life.',
  'levels.',
  'goals.',
  'signs.',
  'paths.',
  'brains.',
  'items.',
  'equipment.',
  'skills.',
  'shop.',
  'recipes.',
] as const

export function nearestFrameworkAction(name: string): string | undefined {
  const prefix = reservedActionPrefixes.find((part) => name.startsWith(part))
  if (!prefix) return undefined
  return Object.keys(frameworkActionParams)
    .filter((action) => action.startsWith(prefix))
    .toSorted((one, two) => distance(name, one) - distance(name, two))[0]
}
