import type { SceneObject3D } from '@automataframework/3d/scene'
import { z } from 'zod'
import { field } from '@automataframework/core'

const name = z.string().min(1)
const fair = field(z.number().positive().optional(), { label: 'Fair size', unitless: 'Times the size of the region' })
const type = <const Kinds extends readonly string[]>(kinds: Kinds) => field(z.enum(kinds), { label: 'Kind' })
const area3D = z.discriminatedUnion('kind', [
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
export type Area3D = z.infer<typeof area3D>
export const worldComponents3D = {
  area3D,
  start3D: z.strictObject({ name: field(name.optional(), { label: 'Name' }) }),
}

export function fairGrow3D(object: SceneObject3D, { hurtGrow = 0.9, helpGrow = 1.1 } = {}) {
  const area = object.components?.area3D as Area3D | undefined
  if (!area) return 1
  if (area.fair !== undefined) return area.fair
  if (area.kind === 'danger' || area.kind === 'death') return hurtGrow
  return area.kind === 'door' || area.kind === 'gravity' ? 1 : helpGrow
}
