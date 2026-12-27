import type { ZodType } from 'zod'
import { valueAt } from './place.ts'
import type { Json } from '../lib/json.ts'
import { fieldKey, fieldOf, type FieldMeta, type ContentPath, type FieldAction } from '../fields/field.ts'
import { definitionOf, selectedSchema } from '../fields/inside.ts'

/**
 * Include optional fields and every union branch, even in a project with no files of this kind.
 * @param schema - Content schema to inspect.
 */
export function inspectorFields(schema: ZodType) {
  const actions: FieldAction[] = []
  const components = new Set<string>()
  const seen = new Set<ZodType>()
  function visit(node: ZodType | null | undefined) {
    if (!node || seen.has(node)) return
    seen.add(node)
    const note = node.meta()?.[fieldKey] as FieldMeta | undefined
    if (Array.isArray(note?.actions)) actions.push(...note.actions)
    const {
      shape,
      items,
      options,
      getter,
      innerType,
      in: input,
      element,
      rest,
      catchall,
      valueType,
    } = definitionOf(node)
    if (shape?.components) {
      const entries = definitionOf(selectedSchema(shape.components, undefined)).shape
      for (const name of Object.keys(entries ?? {})) components.add(name)
    }
    for (const child of [
      ...Object.values(shape ?? {}),
      ...(items ?? []),
      ...(options ?? []),
      getter?.(),
      innerType,
      input,
      element,
      rest,
      catchall,
      valueType,
    ])
      visit(child)
  }
  visit(schema)
  return { actions, components: [...components] }
}

/**
 * Resolve id steps against the current file before selecting the active union branch.
 * @param schema - Schema describing the fields.
 * @param value - Current content value.
 * @param path - Location of the target field.
 */
export function fieldActionsAt(schema: ZodType, value: Json, path: ContentPath): readonly FieldAction[] | undefined {
  let node = schema
  let current: Json | undefined = value
  for (const step of path) {
    const { shape, items, rest, element, catchall, valueType } = definitionOf(selectedSchema(node, current))
    const next =
      typeof step === 'string'
        ? shape && Object.hasOwn(shape, step)
          ? shape[step]
          : (catchall ?? valueType)
        : ((typeof step === 'number' ? (items?.[step] ?? rest) : undefined) ?? element)
    if (!next || current === undefined) return undefined
    current = valueAt(current, [step])
    if (current === undefined && typeof step !== 'string') return undefined
    node = next
  }
  return (fieldOf(node) ?? fieldOf(selectedSchema(node, current)))?.actions ?? []
}
