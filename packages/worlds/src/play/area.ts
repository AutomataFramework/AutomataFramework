import type { SceneObject3D } from '@automataframework/3d/scene'
import { z } from 'zod'
import { field, sceneFields } from '@automataframework/core'

const name = z.string().min(1)
const area3D = sceneFields.area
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
