// A walk over every schema inside the framework's own content kinds.
import { definitionOf as fieldDefinition } from '../../packages/core/src/fields/inside.ts'
import type { ContentKind, FieldMeta } from '@automataframework/core'
import { fieldKey } from '../../packages/core/src/fields/field.ts'
import { chromaticAberrationFilter, lensFlareFilter } from '../../packages/3d/src/index.ts'
import { contentKinds } from './content-kinds.ts'

export type Schema = ContentKind['schema']
export const schemas = Object.entries(contentKinds).map(
  ([name, kind]) => [name, 'safeParse' in kind ? kind : kind.schema] as const,
)
type Definition = {
  type: string
  shape?: Record<string, Schema>
  options?: Schema[]
  defaultValue?: unknown
  items?: Schema[]
} & Partial<Record<'element' | 'valueType' | 'innerType' | 'in' | 'out' | 'left' | 'right', Schema>>
/** One schema in a kind, and the note that holds there: its own, or that of the nearest schema around it. */
export type Place = { path: string; schema: Schema; note: FieldMeta | undefined }

export const definitionOf = (schema: Schema) => fieldDefinition(schema) as Definition
/** Schemas at the same place in the file: what a wrapper holds, and each form of a union. */
export const formsOf = ({ options = [], innerType, in: input, out, left, right }: Definition) =>
  [...options, innerType, input, out, left, right].filter((inner) => inner !== undefined)
/** Controls that edit a whole object or list, so its parts need no notes of their own. One text may be a list of cases. */
export const whole = new Set([
  'commands',
  'words',
  'comparisons',
  'vector2D',
  'vector3D',
  'rotation3D',
  'curve',
  'path2D',
  'path3D',
  'polygon2D',
])

function* places(schema: Schema, path: string, around?: FieldMeta, above: Schema[] = []): Generator<Place> {
  if (above.includes(schema)) return
  const inside = [...above, schema]
  const note = (schema.meta()?.[fieldKey] as FieldMeta | undefined) ?? around
  yield { path, schema, note }
  const definition = definitionOf(schema)
  const kept = note && whole.has(note.control ?? '') ? note : undefined
  for (const [name, inner] of Object.entries(definition.shape ?? {}))
    yield* places(inner, path + '.' + name, kept, inside)
  for (const inner of formsOf(definition)) yield* places(inner, path, note, inside)
  for (const inner of definition.items ?? []) yield* places(inner, path, note, inside)
  for (const inner of [definition.element, definition.valueType])
    if (inner) yield* places(inner, path + '[]', note, inside)
}
/** Every place in every kind, named such as `cameras3D.orbit.turnSpeed`. */
export const all = [
  ...schemas.flatMap(([name, schema]) => Array.from(places(schema, name))),
  ...[chromaticAberrationFilter(), lensFlareFilter()].flatMap(({ settings }) =>
    Array.from(places(settings.schema, settings.name)),
  ),
]
