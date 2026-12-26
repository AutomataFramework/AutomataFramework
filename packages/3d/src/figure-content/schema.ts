import {
  type ContentKind,
  type Quaternion3D,
  type Vector3D,
  changeFields,
  contentValue,
  envelope,
  field,
  kind,
  recordId,
  uniqueIds,
  withIds,
} from '@automataframework/core'
import { z } from 'zod'
import { id, notes, rotation, vector } from '../prefabs/shapes.ts'

export type BoneSocket3D = {
  readonly id: string
  readonly joint: string
  position3D: Vector3D
  rotation3D: Quaternion3D
}
const name = z.string().min(1)
const socket = z.strictObject({
  id: recordId,
  joint: field(name, { label: 'Joint' }),
  position3D: field(vector, notes.position3D),
  rotation3D: field(rotation, notes.rotation3D),
})
const density = z.number().min(1).max(16)
const times = 'Times the density of the body'
const schema = z.strictObject({
  ...envelope('figure3D', 2, id),
  model: field(id, { label: 'Model', reference: 'model3D' }),
  surface: field(z.enum(['mesh', 'splat']).default('mesh'), { label: 'Surface' }),
  rig: z
    .strictObject({
      names: field(z.enum(['humanoid', 'own']).default('humanoid'), { label: 'Joint names' }),
      joints: field(z.record(name, name).optional(), { label: 'Joints' }),
    })
    .prefault({}),
  sockets: z.array(socket).superRefine(uniqueIds).optional(),
  clips: z
    .array(
      z.strictObject({
        id: recordId,
        name: field(name, { label: 'Name' }),
        clip: field(name, { label: 'Clip in the model' }),
        model: field(id.optional(), { label: 'Model', reference: 'model3D' }),
        loop: field(z.boolean().default(true), { label: 'Loops' }),
      }),
    )
    .superRefine(uniqueIds)
    .optional(),
  bake: z
    .strictObject({
      interpolateBindings: field(z.boolean().optional(), { label: 'Blends joints between points' }),
      seed: field(z.int().default(1), { label: 'Seed', unitless: 'Any whole number' }),
      count: field(z.int().min(100).max(262144).default(20000), { label: 'Splats', unit: 'count' }),
      density: z
        .strictObject({
          face: field(density.default(4), { label: 'Density of the face', unitless: times }),
          hands: field(density.default(3), { label: 'Density of the hands', unitless: times }),
        })
        .prefault({}),
    })
    .prefault({}),
})
export type FigureFile3D = z.output<typeof schema>
const figureKind3D: ContentKind<FigureFile3D> = kind({
  name: 'figure3D',
  format: 2,
  path: 'content/{id}.json',
  schema,
  upgrades: { 1: changeFields({ clips: withIds('clip') }) },
  explain(issue) {
    if (issue.code !== 'unrecognized_keys') return undefined
    return issue.keys.map((key) => ({
      path: [...issue.path, key],
      message: `A figure has no field named "${key}".`,
      fix: 'Remove that field.',
    }))
  },
})
export const figureKinds3D = { figure3D: figureKind3D }
export function figure3D(data: z.input<typeof schema>): FigureFile3D {
  return contentValue(figureKind3D, data)
}
