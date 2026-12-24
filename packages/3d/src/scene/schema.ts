import { type ContentKind, contentValue, kind } from '@automataframework/core'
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
  const optional = Object.entries(schemas).map(([name, schema]) => [name, schema.optional()])
  const components: zod.ZodType<Record<string, unknown>> = zod.strictObject(Object.fromEntries(optional))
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

/** The name of the closest thing with an id around a place in the file. */
function nameAround(file: unknown, path: readonly PropertyKey[]) {
  let value = file
  let name = 'Scene'
  for (const key of path) {
    if (!value || typeof value !== 'object') break
    value = Reflect.get(value, key)
    if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') name = `"${value.id}"`
  }
  return name
}

/** Where a path goes into the components of an object or of an override. A prefab may be called `components` too. */
const componentsIn = (path: readonly PropertyKey[]) =>
  path.findIndex(
    (step, at) => step === 'components' && (typeof path[at - 1] === 'number' || path[at - 2] === 'overrides'),
  )

export function sceneKind3D({
  components = {},
}: { components?: Record<string, zod.ZodType> } = {}): ContentKind<Scene3D> {
  return kind({
    name: 'scene3D',
    format: 1,
    path: 'content/{id}.json',
    schema: shape(components),
    explain(issue, file) {
      const { path } = issue
      const name = nameAround(file, path)
      const invalid = (field: PropertyKey, fix: string) => ({
        message: `${name} has an invalid "${String(field)}" field.`,
        fix,
      })
      const at = componentsIn(path)
      // A component's own shape speaks for what is inside it.
      if (issue.code !== 'unrecognized_keys' || (at >= 0 && at < path.length - 1)) {
        const whole = at >= 0 && at === path.length - 1
        const words = whole ? issue.message.replace('expected object', 'expected record') : issue.message
        return invalid(path.at(-1) ?? 'file', words + '.')
      }
      if (at >= 0)
        return issue.keys.map((key) => ({
          path: [...path, key],
          message: `${name} uses a component but nothing in this game reads "${key}".`,
          fix: 'Remove this component.',
        }))
      const key = issue.keys[0]!
      return { path: [...path, key], ...invalid(key, 'Remove the unknown field.') }
    },
  })
}
export const sceneKinds3D = { scene3D: sceneKind3D() }
export function scene3D(data: Scene3D): Scene3D {
  return contentValue(sceneKinds3D.scene3D, data)
}
