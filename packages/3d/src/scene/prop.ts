import { envelope, field, kind, recordId, uniqueIds } from '@automataframework/core'
import { z as zod } from 'zod'
import { id, vector, rotation, region, notes } from '../prefabs/shapes.ts'

const socket = zod.strictObject({
  id: recordId,
  position3D: field(vector, notes.position3D),
  rotation3D: field(rotation.optional(), notes.rotation3D),
})
const schema = zod.strictObject({
  ...envelope('prop3D', 1, id),
  model: field(id, { label: 'Model', control: 'asset', reference: 'model3D' }),
  materials: zod.record(zod.string().min(1), field(id, { label: 'Material', reference: 'material3D' })).optional(),
  collider: region.optional(),
  sockets: zod.array(socket).superRefine(uniqueIds).optional(),
})
/** Describes a reusable 3D prop resource. */
export type PropFile = zod.infer<typeof schema>
/** Validates prop content. */
export const prop = kind({ name: 'prop3D', format: 1, path: 'content/{id}.json', schema })
