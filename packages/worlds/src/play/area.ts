import type { SceneObject } from '@automataframework/3d/scene'
import { z } from 'zod'
import { field, sceneFields } from '@automataframework/core'

const name = z.string().min(1)
const area3D = sceneFields.area
export type Area = z.infer<typeof area3D>
export const worldComponents = {
  area3D,
  start3D: z.strictObject({ name: field(name.optional(), { label: 'Name' }) }),
}

export function fairGrow(object: SceneObject, { hurtGrow = 0.9, helpGrow = 1.1 } = {}) {
  const area = object.components?.area3D as Area | undefined
  if (!area) return 1
  if (area.fair !== undefined) return area.fair
  if (area.kind === 'danger' || area.kind === 'death') return hurtGrow
  return area.kind === 'door' || area.kind === 'gravity' ? 1 : helpGrow
}
