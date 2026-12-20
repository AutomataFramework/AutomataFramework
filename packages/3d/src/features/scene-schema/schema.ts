import { z as zod } from 'zod'

const id = zod.string().regex(/^[a-z][a-z0-9-]*$/)
const vector = zod.strictObject({ x: zod.number(), y: zod.number(), z: zod.number() })
const rotation = vector
  .extend({ w: zod.number() })
  .refine(
    ({ x, y, z, w }) => Math.abs(Math.sqrt(x * x + y * y + z * z + w * w) - 1) <= 0.001,
    'Use a rotation3D of length 1',
  )
const scale = vector.refine(({ x, y, z }) => x !== 0 && y !== 0 && z !== 0, 'Use a nonzero scale3D on each axis')
const region = zod.discriminatedUnion('shape', [
  zod.strictObject({ shape: zod.literal('box'), size3D: vector.refine(({ x, y, z }) => x > 0 && y > 0 && z > 0) }),
  zod.strictObject({ shape: zod.literal('sphere'), radius: zod.number().positive() }),
])
function shape(schemas: Record<string, zod.ZodType>) {
  const components = zod.record(zod.string(), zod.unknown()).superRefine((data, context) => {
    for (const [name, value] of Object.entries(data)) {
      const schema = Object.hasOwn(schemas, name) ? schemas[name] : undefined
      if (!schema)
        context.addIssue({ code: 'custom', path: [name], message: 'nothing in this game reads "' + name + '"' })
      else {
        const result = schema.safeParse(value)
        if (!result.success)
          for (const issue of result.error.issues)
            context.addIssue({ code: 'custom', path: [name, ...issue.path], message: issue.message })
      }
    }
  })
  const fields = {
    position3D: vector.optional(),
    rotation3D: rotation.optional(),
    scale3D: scale.optional(),
    model: zod
      .string()
      .regex(/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)?$/)
      .optional(),
    surface: zod.enum(['mesh', 'splat']).optional(),
  }
  const properties = { visible: zod.boolean().optional(), tags: zod.array(zod.string()).optional() }
  const changes = zod.strictObject({ ...fields, ...properties, components: components.optional() })
  const object = zod
    .strictObject({
      id,
      parent: id.optional(),
      ...fields,
      region: region.optional(),
      ...properties,
      prefab: id.optional(),
      overrides: zod.record(zod.string(), changes).optional(),
      components: components.optional(),
    })
    .superRefine((item, context) => {
      if (item.prefab && (item.model || item.region))
        context.addIssue({ code: 'custom', path: ['prefab'], message: 'Remove the model or region from this instance' })
      if (item.overrides && !item.prefab)
        context.addIssue({ code: 'custom', path: ['overrides'], message: 'Add a prefab for these overrides' })
    })
  const objects = zod.array(object).superRefine((list, context) => {
    const seen = new Set<string>()
    for (const [index, item] of list.entries()) {
      if (seen.has(item.id))
        context.addIssue({ code: 'custom', path: [index, 'id'], message: 'Give each object a unique id' })
      seen.add(item.id)
    }
  })
  return zod.strictObject({
    format: zod.literal(1),
    id,
    kind: zod.literal('scene3D'),
    prefabs: zod.record(id, zod.strictObject({ objects })).optional(),
    objects,
  })
}
export type Scene3D = zod.infer<ReturnType<typeof shape>>
export type SceneObject3D = Scene3D['objects'][number]
export type SceneChange3D = NonNullable<SceneObject3D['overrides']>[string]

export function sceneKind3D({
  components = {},
}: { components?: Record<string, zod.ZodType> } = {}): zod.ZodType<Scene3D> {
  const schema = shape(components)
  return zod.unknown().transform((input, context) => {
    const result = schema.safeParse(input)
    if (result.success) return result.data
    for (const issue of result.error.issues) {
      const path = [...issue.path]
      let value = input
      let name = 'Scene'
      for (const key of path) {
        if (!value || typeof value !== 'object') break
        value = Reflect.get(value, key)
        if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string')
          name = '"' + value.id + '"'
      }
      if (issue.code === 'unrecognized_keys') path.push(issue.keys[0]!)
      const field = String(path.at(-1) ?? 'file')
      const message = issue.code === 'unrecognized_keys' ? 'Remove the unknown field' : issue.message
      const unknownComponent = message.startsWith('nothing in this game reads')
      context.addIssue({
        code: 'custom',
        path,
        message: unknownComponent
          ? name + ' uses a component but ' + message + '.'
          : name + ' has an invalid "' + field + '" field.',
        params: { sentence: true, fix: unknownComponent ? 'Remove this component.' : message + '.' },
      })
    }
    return zod.NEVER
  })
}
export const sceneKinds3D = { scene3D: sceneKind3D() }
export function scene3D(data: Scene3D): Scene3D {
  return sceneKinds3D.scene3D.parse(data)
}
