import type { SceneObject3D } from '@automataframework/3d/scene'
import { z } from 'zod'

const name = z.string().min(1)
const fair = z.number().positive().optional()
const area3D = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('gravity'), scale: z.number().nonnegative(), fair }),
  z.strictObject({ kind: z.literal('danger'), amount: z.int().positive(), fair }),
  z.strictObject({ kind: z.literal('death'), fair }),
  z.strictObject({ kind: z.literal('checkpoint'), sound: name, fair }),
  z.strictObject({ kind: z.literal('door'), to: name, arrive: name, fair }),
  z.strictObject({ kind: z.enum(['win', 'final']), goal: name, fair }),
])
export type Area3D = z.infer<typeof area3D>
export const worldComponents3D = { area3D, start3D: z.strictObject({ name: name.optional() }) }

export function fairGrow3D(object: SceneObject3D, { hurtGrow = 0.9, helpGrow = 1.1 } = {}) {
  const area = object.components?.area3D as Area3D | undefined
  if (!area) return 1
  if (area.fair !== undefined) return area.fair
  if (area.kind === 'danger' || area.kind === 'death') return hurtGrow
  return area.kind === 'door' || area.kind === 'gravity' ? 1 : helpGrow
}
