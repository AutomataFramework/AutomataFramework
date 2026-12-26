import { isObject as record } from '../lib/json.ts'
export { record }
import { z as zod } from 'zod'
import { field } from '../fields/field.ts'
import { changeEach, changeFields, type FieldChange } from '../fields/steps.ts'
import { id } from './appearance.ts'

// Defaults belong to the source. Reading an omitted field in a patch must never pin its current default.
function partialField(schema: zod.ZodType): zod.ZodType {
  const definition = schema.def
  let result = schema
  if (definition.type === 'default' || definition.type === 'prefault' || definition.type === 'optional')
    result = partialField((schema as zod.ZodOptional).unwrap() as zod.ZodType)
  if (definition.type === 'object') {
    const shape = (schema as zod.ZodObject).shape
    result = zod.strictObject(
      Object.fromEntries(
        Object.entries(shape).map(([key, child]) => [key, partialField(child as zod.ZodType).optional()]),
      ),
    )
  }
  if (definition.type === 'union') {
    const options = (schema as zod.ZodUnion).options as zod.ZodType[]
    result = zod.union(options.map(partialField))
  }
  const note = schema.meta()
  return note && result !== schema ? result.meta(note) : result
}

// In the order of their names, so the packages beside a game never change how its scenes are written.
export function components(schemas: Record<string, zod.ZodType>, partial: boolean) {
  const entries = Object.entries(schemas)
    .toSorted(([one], [other]) => (one < other ? -1 : 1))
    .map(([name, schema]) => [name, (partial ? partialField(schema) : schema).optional()])
  const fields: zod.ZodType<Record<string, unknown>, Record<string, unknown>> = zod.strictObject(
    Object.fromEntries(entries),
  )
  return fields.optional()
}

// Lists are fields. A shorter replacement must not retain entries from the source.
export function patch(source: unknown, changes: unknown): unknown {
  if (changes === undefined) return source
  if (!record(source) || !record(changes)) return changes
  const entries = Object.entries(changes).filter(([, value]) => value !== undefined)
  return {
    ...source,
    ...Object.fromEntries(
      entries.map(([key, value]) => [key, patch(Object.hasOwn(source, key) ? source[key] : undefined, value)]),
    ),
  }
}

export function withObjects<File>(file: zod.ZodType<File>, fields: zod.ZodType, schemas: Record<string, zod.ZodType>) {
  const editable = fields as zod.ZodObject
  const changes = (partialField(editable) as zod.ZodObject).extend({ components: components(schemas, true) })
  const object = zod.strictObject({
    id: field(id, { label: 'Id' }),
    parent: field(id.optional(), { label: 'Parent' }),
    ...editable.shape,
    prefab: field(id.optional(), { label: 'Prefab' }),
    overrides: zod.record(zod.string(), changes).optional(),
    components: components(schemas, false),
  })
  const objects = zod.array(object)
  return (file as unknown as zod.ZodObject).extend({
    prefabs: zod.record(id, zod.strictObject({ objects })).optional(),
    objects,
  }) as unknown as zod.ZodType<File>
}

export function changeBodies(name: string, change: FieldChange) {
  const fields = { components: changeFields({ [name]: change }) }
  const overrides = changeEach(changeFields(fields))
  const objects = changeEach(changeFields({ ...fields, overrides }))
  return changeFields({ objects, prefabs: changeEach(changeFields({ objects })) })
}
