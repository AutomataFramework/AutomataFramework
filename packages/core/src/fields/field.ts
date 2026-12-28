import { z } from 'zod'
import type { Json } from '../lib/json.ts'

/** A key, an item found by id, or an index into a fixed-length tuple such as a vector. */
export type ContentStep = string | { readonly id: string } | number
/** Locates a nested content value by fields, indices or IDs. */
export type ContentPath = readonly ContentStep[]

const controls = [
  'number',
  'slider',
  'angle',
  'toggle',
  'text',
  'longText',
  'words',
  'choice',
  'colour',
  'vector2D',
  'vector3D',
  'rotation3D',
  'curve',
  'reference',
  'asset',
  'list',
  'path2D',
  'path3D',
  'polygon2D',
  'commands',
  'conditions',
  'comparisons',
  'actions',
  'hidden',
] as const
/** Selects an inspector control for a field. */
export type FieldControl = (typeof controls)[number]
/** Lists supported units for content fields. */
export const fieldUnits = Object.freeze([
  'metre',
  'centimetre',
  'millimetre',
  'pixel',
  'tile',
  'degree',
  'second',
  'millisecond',
  'tick',
  'frame',
  'hour',
  'percent',
  'share',
  'count',
  'lumen',
  'lux',
  'kelvin',
  'decibel',
  'stop',
  'hertz',
  'kilogram',
  'newton',
  'megabyte',
  'metrePerSecond',
  'metrePerSecondSquared',
  'pixelPerSecond',
  'pixelPerSecondSquared',
  'degreePerSecond',
  'perSecond',
] as const)
/** Names a unit shown alongside a field. */
export type FieldUnit = (typeof fieldUnits)[number]

/**
 * A button in an inspector. It is data: it names a tool command, or it lists values to set. It never holds code.
 * Exactly one of `tool` and `set` is given.
 */
export type FieldAction = {
  id: string
  label: string
  help?: string
  /** The name of a tool command. It gets the file's key and the field's path. */
  tool?: string
  /** More input for that command. */
  params?: Readonly<Record<string, Json>>
  /** Values to write. Each `path` starts at the object that holds the field. A `set` with no `to` removes the value. */
  set?: readonly { path: ContentPath; to?: Json }[]
}
/** Describes how a content field appears in an inspector. */
export type FieldMeta = {
  label: string
  help?: string
  unit?: FieldUnit
  /** Why a number has no unit, such as 'A seed'. A number needs this or `unit`. */
  unitless?: string
  step?: number
  /** Narrower limits for the control. The schema's own checks stay the real limits. */
  min?: number
  max?: number
  group?: string
  control?: FieldControl
  /** The kind or asset kind this string names. */
  reference?: string
  /** Buttons that an inspector shows beside this field. */
  actions?: readonly FieldAction[]
}

/** The one key that holds what a tool may know about a field, in Zod and in JSON Schema alike. */
export const fieldKey = 'x-automata'

/**
 * Says how a tool shows a value. Call it last: a later `.optional()` or `.default()` makes a schema without it.
 * @param schema - Validation schema for the field.
 * @param meta - Editor hints and constraints.
 */
export function field<Schema extends z.ZodType>(schema: Schema, meta: FieldMeta): Schema {
  return schema.meta({ [fieldKey]: meta }) as Schema
}

const text = z.string().min(1)
/** Validates one step in a content path. */
export const contentStep = z.union([z.string(), z.number(), z.strictObject({ id: text })])
/** Validates an action offered for a content field. */
export const fieldActionSchema = z
  .strictObject({
    id: text,
    label: text,
    help: text.optional(),
    tool: text.optional(),
    params: z.record(z.string(), z.json()).optional(),
    set: z
      .array(z.strictObject({ path: z.array(contentStep).min(1), to: z.json().optional() }))
      .min(1)
      .optional(),
  })
  .refine(({ tool, set }) => (tool === undefined) !== (set === undefined), {
    message: 'A button needs exactly one of "tool" and "set".',
    params: { sentence: true, fix: 'Name a command in "tool", or list values in "set".' },
  })
/** The rules for a field's note, wherever it was written. */
export const fieldMetaSchema = z
  .strictObject({
    label: text,
    help: text.optional(),
    unit: z.enum(fieldUnits).optional(),
    unitless: text.optional(),
    step: z.number().positive().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    group: text.optional(),
    control: z.enum(controls).optional(),
    reference: text.optional(),
    actions: z.array(fieldActionSchema).optional(),
  })
  .refine(({ min, max }) => min === undefined || max === undefined || min <= max, {
    path: ['min'],
    message: '"min" is greater than "max".',
    params: { sentence: true, fix: 'Make "min" no greater than "max".' },
  })

type Definition = { type: string; innerType?: z.ZodType; in?: z.ZodType; out?: z.ZodType }
const wrappers: readonly string[] = Object.freeze(['optional', 'default', 'prefault', 'nullable', 'readonly', 'pipe'])
/** A schema, then each schema inside its wrappers. Packages may bring their own copy of Zod, so types are read by name. */
export function* layersOf(schema: z.ZodType): Generator<z.ZodType> {
  yield schema
  const { type, innerType, in: input, out } = schema.def as unknown as Definition
  if (!wrappers.includes(type)) return
  for (const inner of [innerType, input, out]) if (inner) yield* layersOf(inner)
}

/** What `field` said about a schema, also when a wrapper such as `.optional()` was put around it later. */
export function fieldOf(schema: z.ZodType): FieldMeta | undefined {
  for (const layer of layersOf(schema)) {
    const meta = layer.meta()?.[fieldKey]
    if (meta !== undefined) return meta as FieldMeta
  }
  return undefined
}
