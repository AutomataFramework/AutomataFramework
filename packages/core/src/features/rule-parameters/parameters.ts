import type { Extension } from '../extensions/extensions.ts'
import { z } from 'zod'
import { distance } from '../content/say.ts'

const identifier = z.string().min(1)
const amount = z.strictObject({ amount: z.int().positive() })
const byId = z.strictObject({ id: identifier })
const count = z.int().positive().optional()
const counted = byId.extend({ count })
const purchase = z.strictObject({ shop: identifier, item: identifier, count })
const destination = z.strictObject({ map: identifier, place: identifier })
const point = z.strictObject({ x: z.number(), y: z.number() })
const none = z.strictObject({})

/** The same checks are used by registered actions and by automata check before a game runs. */
export const frameworkActionParams = {
  'life.hurt': amount.extend({ from2D: point.optional() }),
  'stats.earn': byId,
  'map.find': destination,
  'map.travel': destination,
  'map.pin': point.extend({ map: identifier }),
  'map.unpin': z.strictObject({ map: identifier, slot: z.int().min(0).max(7) }),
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
  'equipment.equip': byId,
  'equipment.unequip': z.strictObject({ slot: identifier }),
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
  'stats.',
  'map.',
] as const

export function actionCatalog(extensions: readonly Extension[]): {
  shapes: Readonly<Record<string, z.ZodType>>
  prefixes: readonly string[]
  nearest(name: string): string | undefined
} {
  const shapes = Object.fromEntries(extensions.flatMap((one) => Object.entries(one.actions ?? {})))
  const prefixes = extensions.flatMap((one) => one.prefixes ?? [])
  return { shapes, prefixes, nearest: (name: string) => nearest(name, prefixes, shapes) }
}

export function nearestFrameworkAction(name: string): string | undefined {
  return nearest(name, reservedActionPrefixes, frameworkActionParams)
}

function nearest(name: string, prefixes: readonly string[], shapes: object): string | undefined {
  const prefix = prefixes.find((part) => name.startsWith(part))
  if (!prefix) return undefined
  return Object.keys(shapes)
    .filter((action) => action.startsWith(prefix))
    .toSorted((one, two) => distance(name, one) - distance(name, two))[0]
}
