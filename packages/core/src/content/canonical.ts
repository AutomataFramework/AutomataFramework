import { contentMeaning } from '../content-set/meaning.ts'
import type { ZodType } from 'zod'
import type { ContentKind } from '../kinds/kind.ts'
import { hashJson } from '../lib/hash-json.ts'
import { type Json, isObject } from '../lib/json.ts'
import { insideOf, definitionOf, type Definition } from '../fields/inside.ts'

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
  readBack?: unknown,
): Record<string, unknown> {
  const values = composedKeys(record)
  const order = new Set([...first, ...Object.keys(shape), ...[...values.keys()].toSorted()])
  return Object.fromEntries(
    [...order].flatMap((name) => {
      if (!values.has(name)) return []
      const known = Object.hasOwn(shape, name)
      const schema = known ? shape[name] : (catchall ?? valueType)
      const original = values.get(name)
      const restored = isObject(readBack) ? readBack[name] : undefined
      const value = canonical(schema, original, chosen || (known && name === 'overrides'), [], restored)
      if (chosen || first.includes(name) || !isDefault(schema, value)) return [[name, value]]
      return readBack !== undefined && JSON.stringify(original) !== JSON.stringify(restored) ? [[name, value]] : []
    }),
  )
}

function canonical(
  schema: ZodType | null | undefined,
  value: unknown,
  chosen = false,
  first: readonly string[] = [],
  readBack?: unknown,
): unknown {
  if (typeof value === 'string') return value.normalize('NFC')
  if (value === 0) return 0 // also for -0
  if (typeof value !== 'object' || value === null) return value
  const inside: Partial<Definition> = insideOf(schema, value) ?? {}
  if (!Array.isArray(value)) return canonicalRecord(inside, value as Record<string, unknown>, first, chosen, readBack)
  return value.map((item, index) => canonical(inside.items?.[index] ?? inside.rest ?? inside.element, item, chosen))
}

/**
 * The one form of a value of this kind, in its newest format. A field that equals its schema default is left out,
 * except inside `overrides`. Fields follow the order of the schema, and the keys of a record are sorted. A field that
 * the schema does not know is kept, after the others.
 * @param kind - Content definition to apply.
 * @param value - Content to normalise.
 */
export function canonicalize(kind: Pick<ContentKind, 'schema'>, value: unknown): Json {
  const first = isObject(value) && typeof value.format === 'number' ? lines : []
  // A preprocessor can supply defaults based on a sibling field. Use the same input for raw and parsed files,
  // then check what the reader would restore before dropping an explicit choice.
  const definition = kind.schema.def as unknown as Definition
  const preprocessor = definition.type === 'pipe' && definition.in?.def.type === 'transform' && definition.in
  if (!preprocessor) return canonical(kind.schema, value, false, first) as Json
  const input = preprocessor.safeParse(value)
  const prepared = input.success ? input.data : value
  const result = canonical(kind.schema, prepared, false, first) as Json
  const restored = kind.schema.safeParse(result)
  return restored.success ? (canonical(kind.schema, prepared, false, first, restored.data) as Json) : result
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
 * @param kind - Content definition to apply.
 * @param value - Content to serialise.
 */
export function writeContent(kind: Pick<ContentKind, 'schema'>, value: unknown): string {
  return written(canonicalize(kind, value)) + '\n'
}

/**
 * The hash of what a value says. The layout of its file, the order of its keys and a written default change nothing.
 * @param kind - Content definition to apply.
 * @param value - Content to hash.
 */
export function contentHash(kind: Pick<ContentKind, 'schema'>, value: unknown): string {
  return hashJson(contentMeaning(canonicalize(kind, value)))
}
