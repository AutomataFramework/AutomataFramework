import { type ZodType, z } from 'zod'
import { type Problem, type Result, fail, ok } from '../lib/result.ts'
import type { Path } from '../kinds/extensions.ts'
import { parseJson } from '../kinds/locate.ts'
import { problem } from '../kinds/problems.ts'
import { type ContentKind, kind } from '../kinds/kind.ts'
import { type Shape, sayAll } from '../kinds/say.ts'
import { fieldKey, fieldMetaSchema, layersOf } from '../kinds/field.ts'

/** A checker made from a JSON Schema, for a package that writes its kinds without Zod. */
export function schemaFromJson<Value>(shape: object): ZodType<Value> {
  return z.fromJSONSchema(shape as never) as ZodType<Value>
}

/**
 * A kind of content file (Type Object): its checker, its shape as JSON Schema for the words of a mistake, and whether
 * it is the game's own (its schema leaves out the first three lines, which every file has).
 */
export type Kind = { check: ZodType; shape: Shape | undefined; own: boolean }
/** The kinds a game checks with, by name (Registry): the framework's and its own. */
export type Kinds = Record<string, Kind | ContentKind>

type Registration = Omit<Kind, 'check'> & { resolve(format: number, path: string): ContentKind }
export type Registry = Record<string, Registration>

/** The format that a schema asks for in its own `format` line, for a kind that is only a schema. */
function formatOf(schema: ZodType): number | undefined {
  for (const layer of layersOf(schema)) {
    const line = (layer.def as { shape?: Record<string, ZodType> }).shape?.format
    if (!line) continue
    for (const { def } of layersOf(line)) {
      const { values = [] } = def as { values?: readonly unknown[] }
      const formats = values.filter((value) => typeof value === 'number')
      if (formats.length) return Math.max(...formats)
    }
  }
  return undefined
}

/** A schema-only kind takes its version from its `format` line, and its location from the first listed file we read. */
function register(name: string, source: ZodType | ContentKind, ownShape?: Shape): Registration {
  let definition = 'safeParse' in source ? undefined : kind(source)
  if (definition && definition.name !== name)
    throw new Error(`The kind "${definition.name}" was registered as "${name}".`)
  const check = 'safeParse' in source ? source : source.schema
  let shape = ownShape
  return {
    own: ownShape !== undefined,
    get shape() {
      return (shape ??= shapeOf(check))
    },
    resolve(format, path) {
      return (definition ??= kind({ name, format: formatOf(check) ?? format, path, schema: check }))
    },
  }
}

export function registrationOf(name: string, source: Kind | ContentKind | Registration): Registration {
  if ('resolve' in source) return source
  if ('schema' in source) return register(name, source)
  const { check, own, shape } = source
  return { own, shape, resolve: register(name, check).resolve }
}

/** The JSON Schema keywords a game's kind may use; the game cannot check any other yet. */
const keywords: readonly string[] = Object.freeze([
  'type',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'pattern',
  'enum',
  'const',
  'default',
  'description',
  'examples',
  fieldKey,
  // Notes that change nothing, which guides often start a file with.
  '$schema',
  'title',
])

/** A framework kind written in Zod. Its shape is worked out the first time a mistake needs it. */
function shapeOf(check: ZodType): Shape | undefined {
  try {
    return z.toJSONSchema(check, { io: 'input', unrepresentable: 'any' }) as Shape
  } catch {
    return undefined
  }
}

/** Every keyword in a schema the game cannot check, with where it is. */
function unknownKeywords(schema: unknown, path: Path = []): Path[] {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return []
  const found: Path[] = []
  for (const [key, value] of Object.entries(schema)) {
    if (!keywords.includes(key)) found.push([...path, key])
    else if (key === 'properties' && value !== null && typeof value === 'object')
      for (const [name, inner] of Object.entries(value)) found.push(...unknownKeywords(inner, [...path, key, name]))
    else if (key === 'items' || key === 'additionalProperties') found.push(...unknownKeywords(value, [...path, key]))
  }
  return found
}

/** Every field note in a schema that breaks a rule, such as a button that has no label. */
function noteProblems(schema: unknown, where: { file: string; lineOf(path: Path): number }): Problem[] {
  function visit(value: unknown, path: Path): Problem[] {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return []
    const { [fieldKey]: note, properties, items, additionalProperties } = value as Record<string, unknown>
    const { error } = note === undefined ? {} : fieldMetaSchema.safeParse(note)
    const issues = (error?.issues ?? []).map((issue) =>
      Object.assign(issue, { path: [...path, fieldKey, ...issue.path] }),
    )
    return [
      ...sayAll(issues, { ...where, kind: 'kind', value: schema }),
      ...Object.entries(properties ?? {}).flatMap(([name, inner]) => visit(inner, [...path, 'properties', name])),
      ...visit(items, [...path, 'items']),
      ...visit(additionalProperties, [...path, 'additionalProperties']),
    ]
  }
  return visit(schema, [])
}

/**
 * Reads the kinds a game lists in `automata.json` (each a JSON Schema file under `content/kinds/`) and makes a checker
 * of each with `z.fromJSONSchema` (Factory Method). `framework` holds the kinds the game may not name again.
 */
export async function readKinds(
  read: (path: string) => Promise<string>,
  listed: readonly { kind: string; path: string }[],
  listedLine: (index: number, field: 'kind' | 'path') => number,
  framework: Readonly<Record<string, ZodType | ContentKind>>,
): Promise<Result<Registry>> {
  const kinds: Registry = {}
  const problems: Problem[] = []
  for (const [index, { kind: kindName, path }] of listed.entries()) {
    const at = (message: string, fix: string, field: 'kind' | 'path' = 'path'): void => {
      problems.push(problem('automata.json', listedLine(index, field), message, fix))
    }
    if (Object.hasOwn(kinds, kindName)) {
      at(`The kind "${kindName}" is listed twice.`, 'List each kind once.', 'kind')
      continue
    }
    if (
      Object.hasOwn(framework, kindName) ||
      ['dialogue', 'sequence', 'found', 'tips', 'difficulty'].includes(kindName)
    ) {
      at(`"${kindName}" is a kind the framework already has.`, 'Give your kind another name.', 'kind')
      continue
    }
    const name = path.split('/').at(-1) ?? path
    if (!path.startsWith('content/kinds/') || !path.endsWith('.json')) {
      at(`${path} is not in content/kinds/.`, `Move it to content/kinds/${name} and list it there.`)
      continue
    }
    let text: string
    try {
      // oxlint-disable-next-line no-await-in-loop -- one file after another keeps the problems in file order
      text = await read(path)
    } catch {
      at(`${path} is not there.`, `Put ${path} in the game's folder, or take it out of automata.json.`)
      continue
    }
    const parsed = parseJson(text)
    if (!parsed.ok) {
      at(
        `${path} is not a file the game can read yet.`,
        `Look for a missing comma, quote or bracket near line ${parsed.line} of ${path}.`,
      )
      continue
    }
    const unknown = unknownKeywords(parsed.value)
    if (unknown.length > 0) {
      for (const where of unknown) {
        const word = String(where.at(-1))
        problems.push(
          problem(
            path,
            parsed.lineOf(where),
            `This file uses "${word}", which the game cannot check yet.`,
            `Take "${word}" out.`,
          ),
        )
      }
      continue
    }
    const notes = noteProblems(parsed.value, { file: path, lineOf: parsed.lineOf })
    if (notes.length > 0) {
      problems.push(...notes)
      continue
    }
    try {
      kinds[kindName] = register(kindName, schemaFromJson(parsed.value as Shape), parsed.value as Shape)
    } catch {
      at(`${path} is not a shape the game can read.`, `Look at how ${path} is written.`)
    }
  }
  if (problems.length > 0) return fail(problems)
  for (const [name, source] of Object.entries(framework)) kinds[name] = register(name, source)
  return ok(kinds)
}
