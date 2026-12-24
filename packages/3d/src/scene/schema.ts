import {
  type ContentKind,
  changeEach,
  changeFields,
  contentValue,
  envelope,
  field,
  kind,
  withIds,
} from '@automataframework/core'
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
  zod.strictObject({
    shape: field(zod.literal('box'), { label: 'Shape' }),
    size3D: field(
      vector.refine(({ x, y, z }) => x > 0 && y > 0 && z > 0),
      { label: 'Size', unit: 'metre', control: 'vector3D' },
    ),
  }),
  zod.strictObject({
    shape: field(zod.literal('sphere'), { label: 'Shape' }),
    radius: field(zod.number().positive(), { label: 'Radius', unit: 'metre' }),
  }),
])
const notes = {
  position3D: { label: 'Position', unit: 'metre', control: 'vector3D' },
  rotation3D: { label: 'Rotation', unitless: 'A quaternion of length 1', control: 'rotation3D' },
  scale3D: { label: 'Scale', unitless: 'Times its own size', control: 'vector3D' },
  visible: { label: 'Visible' },
  tags: { label: 'Tags' },
} as const
function shape(schemas: Record<string, zod.ZodType>) {
  // In the order of their names, so the packages beside a game never change how its scenes are written.
  const optional = Object.entries(schemas)
    .toSorted(([one], [other]) => (one < other ? -1 : 1))
    .map(([name, schema]) => [name, schema.optional()])
  const components: zod.ZodType<Record<string, unknown>, Record<string, unknown>> = zod.strictObject(
    Object.fromEntries(optional),
  )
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
    position3D: field(vector.optional(), notes.position3D),
    rotation3D: field(rotation.optional(), notes.rotation3D),
    scale3D: field(scale.optional(), notes.scale3D),
    ...drawn,
    visible: field(zod.boolean().optional(), notes.visible),
    tags: field(zod.array(zod.string()).optional(), notes.tags),
    components: components.optional(),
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
    ...envelope('scene3D', 2, id),
    prefabs: zod.record(id, zod.strictObject({ objects })).default({}),
    objects,
  })
}
/** A scene as code may write it. A loaded one fits too. */
export type Scene3D = zod.input<ReturnType<typeof shape>>
export type SceneObject3D = Scene3D['objects'][number]
export type SceneChange3D = NonNullable<SceneObject3D['overrides']>[string]

const nameShapes = changeFields({ components: changeFields({ body3D: changeFields({ shapes: withIds('shape') }) }) })
const nameObjects = changeFields({
  objects: changeEach((item) => changeFields({ overrides: changeEach(nameShapes) })(nameShapes(item))),
})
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
    format: 2,
    path: 'content/{id}.json',
    schema: shape(components),
    upgrades: { 1: (file) => changeFields({ prefabs: changeEach(nameObjects) })(nameObjects(file)) },
    explain(issue, file) {
      const { path } = issue
      const name = nameAround(file, path)
      const invalid = (part: PropertyKey, fix: string) => ({
        message: `${name} has an invalid "${String(part)}" field.`,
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
