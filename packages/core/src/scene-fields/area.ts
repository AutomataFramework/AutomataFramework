import { z } from 'zod'
import { field } from '../fields/field.ts'

const name = z.string().min(1)
const fair = field(z.number().positive().optional(), { label: 'Fair size', unitless: 'Times the size of the region' })
const type = <const Kinds extends readonly string[]>(kinds: Kinds) => field(z.enum(kinds), { label: 'Kind' })
export const area = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: type(['gravity']),
    scale: field(z.number().nonnegative(), { label: 'Gravity', unitless: 'Times the gravity of the world' }),
    fair,
  }),
  z.strictObject({
    kind: type(['danger']),
    amount: field(z.int().positive(), { label: 'Hurts by', unit: 'count' }),
    fair,
  }),
  z.strictObject({ kind: type(['death']), fair }),
  z.strictObject({ kind: type(['checkpoint']), sound: field(name, { label: 'Sound', reference: 'sound' }), fair }),
  z.strictObject({
    kind: type(['door']),
    to: field(name, { label: 'Leads to', reference: 'places' }),
    arrive: field(name, { label: 'Arrive at' }),
    fair,
  }),
  z.strictObject({ kind: type(['win', 'final']), goal: field(name, { label: 'Goal' }), fair }),
])
export function areaWithSize(size2D: z.ZodType) {
  return z.union(area.options.map((option) => option.extend({ size2D })))
}
