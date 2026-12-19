import { z } from 'zod'
import { distance } from '../content/say.ts'

const identifier = z.string().min(1)
const amount = z.strictObject({ amount: z.int().positive() })
const destination = z.strictObject({ map: identifier, place: identifier })
const point = z.strictObject({ x: z.number(), y: z.number() })
const none = z.strictObject({})

/** The same checks are used by registered actions and by automata check before a game runs. */
export const frameworkActionParams = {
  'life.hurt': amount.extend({ from2D: point.optional() }),
  'stats.earn': z.strictObject({ id: identifier }),
  'map.find': destination,
  'map.travel': destination,
  'map.pin': point.extend({ map: identifier }),
  'map.unpin': z.strictObject({ map: identifier, slot: z.int().min(0).max(7) }),
  'life.heal': amount,
  'life.kill': none,
  'levels.change': z.strictObject({ to: identifier, arrive: identifier }),
  'levels.checkpoint': none,
  'paths.block': z.strictObject({ id: identifier, closed: z.boolean() }),
  'goals.complete': z.strictObject({ id: identifier }),
  'signs.show': z.strictObject({ words: identifier, ticks: z.int().positive().optional() }),
}

export const reservedActionPrefixes = [
  'life.',
  'levels.',
  'goals.',
  'signs.',
  'paths.',
  'brains.',
  'stats.',
  'map.',
] as const

export function nearestFrameworkAction(name: string): string | undefined {
  const prefix = reservedActionPrefixes.find((part) => name.startsWith(part))
  if (!prefix) return undefined
  return Object.keys(frameworkActionParams)
    .filter((action) => action.startsWith(prefix))
    .toSorted((one, two) => distance(name, one) - distance(name, two))[0]
}
