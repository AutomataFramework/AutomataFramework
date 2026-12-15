import { type ZodType, z } from 'zod'
import { type Problem, type Result, fail, ok } from '../../lib/result.ts'
import { type Path, parseJson } from './locate.ts'
import { problem } from './problems.ts'
import type { Shape } from './say.ts'

/**
 * A kind of content file (Type Object): its checker, its shape as JSON Schema for the words of a mistake, and whether
 * it is the game's own (its schema leaves out the first three lines, which every file has).
 */
export type Kind = { check: ZodType; shape: Shape | undefined; own: boolean }
/** The kinds a game checks with, by name (Registry): the framework's and its own. */
export type Kinds = Record<string, Kind>

/** The JSON Schema keywords a game's kind may use; the game cannot check any other yet. */
const keywords = new Set([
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
  'description',
  'examples',
  // Notes that change nothing, which guides often start a file with.
  '$schema',
  'title',
])

/** A framework kind written in Zod. Its shape is worked out the first time a mistake needs it. */
export function frameworkKind(check: ZodType): Kind {
  let shape: Shape | undefined
  let made = false
  return {
    check,
    own: false,
    get shape() {
      if (!made) {
        made = true
        try {
          shape = z.toJSONSchema(check, { io: 'input', unrepresentable: 'any' }) as Shape
        } catch {
          shape = undefined
        }
      }
      return shape
    },
  }
}

/** Every keyword in a schema the game cannot check, with where it is. */
function unknownKeywords(schema: unknown, path: Path = []): Path[] {
  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) return []
  const found: Path[] = []
  for (const [key, value] of Object.entries(schema)) {
    if (!keywords.has(key)) found.push([...path, key])
    else if (key === 'properties' && value !== null && typeof value === 'object')
      for (const [name, inner] of Object.entries(value)) found.push(...unknownKeywords(inner, [...path, key, name]))
    else if (key === 'items' || key === 'additionalProperties') found.push(...unknownKeywords(value, [...path, key]))
  }
  return found
}

/**
 * Reads the kinds a game lists in `automata.json` (each a JSON Schema file under `content/kinds/`) and makes a checker
 * of each with `z.fromJSONSchema` (Factory Method). `framework` holds the kinds the game may not name again.
 */
export async function readKinds(
  read: (path: string) => Promise<string>,
  listed: readonly { kind: string; path: string }[],
  listedLine: (index: number, field: 'kind' | 'path') => number,
  framework: Readonly<Record<string, unknown>>,
): Promise<Result<Kinds>> {
  const kinds: Kinds = {}
  const problems: Problem[] = []
  for (const [index, { kind, path }] of listed.entries()) {
    const at = (message: string, fix: string, field: 'kind' | 'path' = 'path'): void => {
      problems.push(problem('automata.json', listedLine(index, field), message, fix))
    }
    if (kind in kinds) {
      at(`The kind "${kind}" is listed twice.`, 'List each kind once.', 'kind')
      continue
    }
    if (kind in framework) {
      at(`"${kind}" is a kind the framework already has.`, 'Give your kind another name.', 'kind')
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
    try {
      kinds[kind] = { check: z.fromJSONSchema(parsed.value as never), shape: parsed.value as Shape, own: true }
    } catch {
      at(`${path} is not a shape the game can read.`, `Look at how ${path} is written.`)
    }
  }
  return problems.length > 0 ? fail(problems) : ok(kinds)
}

// Until the shell hands its kinds to `loadGame` (step 9, S9-1b's first commit), a kind may still be added here.
const added = new Map<string, ZodType>()
/** @deprecated Hand framework kinds to `loadGame` as `{ kinds }`. Goes once the shell does. */
export function defineKind(kind: string, schema: ZodType): void {
  added.set(kind, schema)
}
/** @deprecated Read with `defineKind`; goes with it. */
export const addedKinds = (): Record<string, ZodType> => Object.fromEntries(added)
