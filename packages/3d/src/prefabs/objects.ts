import { field, sceneFields } from '@automataframework/core'
import { z as zod } from 'zod'
import { id, vector, rotation, scale, region, notes } from './shapes.ts'

export function objectsOf(schemas: Record<string, zod.ZodType>) {
  const componentFields = (patch: boolean) => sceneFields.components(schemas, patch)
  const drawn = {
    model: field(
      zod
        .string()
        .regex(/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)?$/)
        .optional(),
      { label: 'Model', reference: 'model3D' },
    ),
    surface: field(zod.enum(['mesh', 'splat']).optional(), { label: 'Surface' }),
  }
  // A change that leaves a field out keeps what the prefab says, so only an object of a scene has defaults.
  const changes = zod.strictObject({
    position3D: field(vector.partial().optional(), notes.position3D),
    rotation3D: field(rotation.optional(), notes.rotation3D),
    scale3D: field(
      vector
        .partial()
        .refine((value) => Object.values(value).every((axis) => axis !== 0), 'Use a nonzero scale3D on each axis')
        .optional(),
      notes.scale3D,
    ),
    ...drawn,
    visible: field(zod.boolean().optional(), notes.visible),
    tags: field(zod.array(zod.string()).optional(), notes.tags),
    components: componentFields(true),
  })
  const object = zod
    .strictObject({
      id: field(id, { label: 'Id' }),
      parent: field(id.optional(), { label: 'Parent' }),
      position3D: field(vector.default({ x: 0, y: 0, z: 0 }), notes.position3D),
      rotation3D: field(rotation.default({ x: 0, y: 0, z: 0, w: 1 }), notes.rotation3D),
      scale3D: field(scale.default({ x: 1, y: 1, z: 1 }), notes.scale3D),
      ...drawn,
      region: region.optional(),
      visible: field(zod.boolean().default(true), notes.visible),
      tags: field(zod.array(zod.string()).default([]), notes.tags),
      prefab: field(id.optional(), { label: 'Prefab' }),
      overrides: zod.record(zod.string(), changes).optional(),
      components: componentFields(false),
    })
    .superRefine((item, context) => {
      if (item.prefab && (item.model || item.region))
        context.addIssue({ code: 'custom', path: ['prefab'], message: 'Remove the model or region from this instance' })
      if (item.overrides && !item.prefab)
        context.addIssue({ code: 'custom', path: ['overrides'], message: 'Add a prefab for these overrides' })
    })
  return zod.array(object).superRefine((list, context) => {
    const seen = new Set<string>()
    for (const [index, item] of list.entries()) {
      if (seen.has(item.id))
        context.addIssue({ code: 'custom', path: [index, 'id'], message: 'Give each object a unique id' })
      seen.add(item.id)
    }
  })
}

/** Describes an object in the 3D scene hierarchy. */
export type SceneObject = zod.input<ReturnType<typeof objectsOf>>[number]
/** Specifies changes to a scene object's fields. */
export type SceneChange3D = NonNullable<SceneObject['overrides']>[string]
export type ObjectGroup3D = { objects: SceneObject[] }
