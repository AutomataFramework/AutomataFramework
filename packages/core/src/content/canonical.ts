import type { ZodType } from 'zod'
import type { ContentKind } from '../kinds/kind.ts'
import { hashJson } from '../lib/hash-json.ts'
import { type Json, isObject } from '../lib/json.ts'

/** The parts of a Zod schema that say what is inside a value. Packages may bring their own copy of Zod. */
type Definition = {
  type: string
  shape?: Readonly<Record<string, ZodType>>
  items?: readonly ZodType[]
  options?: readonly ZodType[]
  defaultValue?: unknown
  getter?: () => ZodType
} & Partial<Record<'element' | 'valueType' | 'catchall' | 'rest' | 'innerType' | 'in', ZodType | null>>
const definitionOf = (schema: ZodType) => schema.def as unknown as Definition

/** What says what is inside this value: the schema within any wrappers, or the form of a union that takes the value. */
function insideOf(schema: ZodType | null | undefined, value: unknown): Definition | undefined {
  if (!schema) return undefined
  const definition = definitionOf(schema)
  const { innerType, in: input, getter, options } = definition
  const inner = innerType ?? input ?? getter?.() ?? options?.find((form) => form.safeParse(value).success)
  return inner ? insideOf(inner, value) : definition
}

/** Whether a reader would put this same value back if the field were left out. */
function isDefault(schema: ZodType | null | undefined, value: unknown): boolean {
  if (!schema) return false
  const { type, innerType, defaultValue } = definitionOf(schema)
  if (type !== 'default' && type !== 'prefault') return isDefault(innerType, value)
  return JSON.stringify(canonical(innerType, defaultValue)) === JSON.stringify(value)
}

/** Keys that differ only in how an accent is stored would become one, so such a record keeps them as they are. */
function composedKeys(record: Readonly<Record<string, unknown>>): Map<string, unknown> {
  const entries = Object.entries(record).filter(([, value]) => value !== undefined)
  const composed = new Map(entries.map(([key, value]) => [key.normalize('NFC'), value]))
  return composed.size === entries.length ? composed : new Map(entries)
}

/** The lines that every file starts with. They say what the file is, so they are written also when they are defaults. */
const lines: readonly string[] = Object.freeze(['format', 'id', 'uid', 'kind'])

/** `chosen`: the value is inside `overrides`, where writing a default down is a choice. */
function canonicalRecord(
  { shape = {}, catchall, valueType }: Partial<Definition>,
  record: Readonly<Record<string, unknown>>,
  first: readonly string[],
  chosen: boolean,
): Record<string, unknown> {
  const values = composedKeys(record)
  const order = new Set([...first, ...Object.keys(shape), ...[...values.keys()].toSorted()])
  return Object.fromEntries(
    [...order].flatMap((name) => {
      if (!values.has(name)) return []
      const known = Object.hasOwn(shape, name)
      const schema = known ? shape[name] : (catchall ?? valueType)
      const value = canonical(schema, values.get(name), chosen || (known && name === 'overrides'))
      return !chosen && !first.includes(name) && isDefault(schema, value) ? [] : [[name, value]]
    }),
  )
}

function canonical(
  schema: ZodType | null | undefined,
  value: unknown,
  chosen = false,
  first: readonly string[] = [],
): unknown {
  if (typeof value === 'string') return value.normalize('NFC')
  if (value === 0) return 0 // also for -0
  if (typeof value !== 'object' || value === null) return value
  const inside: Partial<Definition> = insideOf(schema, value) ?? {}
  if (!Array.isArray(value)) return canonicalRecord(inside, value as Record<string, unknown>, first, chosen)
  return value.map((item, index) => canonical(inside.items?.[index] ?? inside.rest ?? inside.element, item, chosen))
}

/**
 * The one form of a value of this kind, in its newest format. A field that equals its schema default is left out,
 * except inside `overrides`. Fields follow the order of the schema, and the keys of a record are sorted. A field that
 * the schema does not know is kept, after the others.
 */
export function canonicalize(kind: Pick<ContentKind, 'schema'>, value: unknown): Json {
  const first = isObject(value) && typeof value.format === 'number' ? lines : []
  return canonical(kind.schema, value, false, first) as Json
}

/** The width and height of a block of tiles. */
const block = 32
const numbersIn = (list: readonly number[]) => list.map((number) => JSON.stringify(number)).join(', ')
function written(value: Json, indent = ''): string {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  const inner = indent + '  '
  const wrapped = (open: string, parts: readonly string[], close: string) =>
    parts.length === 0
      ? open + close
      : open + '\n' + parts.map((part) => inner + part).join(',\n') + '\n' + indent + close
  if (!Array.isArray(value))
    return wrapped(
      '{',
      Object.entries(value).map(([key, item]) => JSON.stringify(key) + ': ' + written(item, inner)),
      '}',
    )
  if (value.length === 0 || value.some((item) => typeof item !== 'number'))
    return wrapped(
      '[',
      value.map((item) => written(item, inner)),
      ']',
    )
  if (value.length !== block * block) return '[' + numbersIn(value) + ']'
  const rows = Array.from({ length: block }, (_, row) => numbersIn(value.slice(row * block, (row + 1) * block)))
  return wrapped('[', rows, ']')
}

/**
 * The text of a content file. Equal values give equal text, so one changed field is one changed line. A list of plain
 * numbers stays on one line, and a block of 32 by 32 tiles is 32 lines.
 */
export function writeContent(kind: Pick<ContentKind, 'schema'>, value: unknown): string {
  return written(canonicalize(kind, value)) + '\n'
}

/** The hash of what a value says. The layout of its file, the order of its keys and a written default change nothing. */
export function contentHash(kind: Pick<ContentKind, 'schema'>, value: unknown): string {
  return hashJson(canonicalize(kind, value))
}
