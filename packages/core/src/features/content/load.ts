import type { ZodType } from 'zod'
import { type Problem, type Result, fail, ok } from '../../lib/result.ts'
import { type Context, context } from '../context/context.ts'
import { kindSchema } from './kinds.ts'
import { parseJson } from './locate.ts'
import { parseToml } from './toml.ts'
import { type Manifest, envelopeSchema, manifestSchema } from './manifest.ts'
import { fromZod, problem } from './problems.ts'

export type Read = (path: string) => Promise<string>
export type Content = { manifest: Manifest; files: Record<string, unknown> }
/** `kinds`: the framework kinds the caller has (the shell's), checked beside core's own. */
export type LoadOptions = { kinds?: Record<string, ZodType> }

// The game's loaded files live in its context, so two games on one page each read their own.
const key = Symbol('content')
const loadedIn = (own: Context) => own.parts.get(key) as Content | undefined

/** Reads and checks one JSON or TOML file. */
async function readJson(
  read: Read,
  file: string,
  listedAt?: { file: string; line: number },
): Promise<Result<{ value: unknown; lineOf: (p: (string | number)[]) => number }>> {
  let text: string
  try {
    text = await read(file)
  } catch {
    return fail([
      problem(
        listedAt?.file ?? file,
        listedAt?.line ?? 1,
        `${file} is not there.`,
        `Put ${file} in the game's folder, or take it out of automata.json.`,
      ),
    ])
  }
  const parsed = file.endsWith('.toml') ? parseToml(text) : parseJson(text)
  if (!parsed.ok) return fail([problem(file, parsed.line, `${parsed.message}.`, `Fix line ${parsed.line} of ${file}.`)])
  return ok(parsed)
}

/**
 * Reads `automata.json`, then every file it lists, into `into` (the context provided now, taken before the first
 * wait). A file it does not list is never read.
 */
export async function loadGame(
  read: Read,
  into: Context = context(),
  options: LoadOptions = {},
): Promise<Result<Content>> {
  const top = await readJson(read, 'automata.json')
  if (!top.ok) return top
  const m = manifestSchema.safeParse(top.value.value)
  if (!m.success) return fail(fromZod('automata.json', m.error, top.value.lineOf))
  const manifest = m.data
  const problems: Problem[] = []
  const files: Record<string, unknown> = {}
  const seen = new Set<string>()
  for (const [index, entry] of manifest.content.entries()) {
    if (seen.has(entry.id)) {
      problems.push(
        problem(
          'automata.json',
          top.value.lineOf(['content', index, 'id']),
          `The id "${entry.id}" is used twice.`,
          'Give each file its own id.',
        ),
      )
      continue
    }
    seen.add(entry.id)
    // oxlint-disable-next-line no-await-in-loop -- one file after another keeps the problems in file order
    const file = await readJson(read, entry.path, {
      file: 'automata.json',
      line: top.value.lineOf(['content', index, 'path']),
    })
    if (!file.ok) {
      problems.push(...file.problems)
      continue
    }
    const envelope = envelopeSchema.safeParse(file.value.value)
    if (!envelope.success) {
      problems.push(...fromZod(entry.path, envelope.error, file.value.lineOf))
      continue
    }
    if (envelope.data.id !== entry.id || envelope.data.kind !== entry.kind) {
      problems.push(
        problem(
          entry.path,
          file.value.lineOf(['id']),
          `${entry.path} says it is "${envelope.data.kind}" "${envelope.data.id}", but automata.json lists it as "${entry.kind}" "${entry.id}".`,
          `Make the "id" and "kind" in ${entry.path} the same as in automata.json.`,
        ),
      )
      continue
    }
    const schema = options.kinds?.[entry.kind] ?? kindSchema(entry.kind)
    const checked = schema?.safeParse(file.value.value)
    if (checked && !checked.success) {
      problems.push(...fromZod(entry.path, checked.error, file.value.lineOf))
      continue
    }
    files[entry.id] = checked ? checked.data : file.value.value
  }
  if (problems.length > 0) return fail(problems)
  const loaded: Content = { manifest, files }
  into.parts.set(key, loaded)
  return ok(loaded)
}

/** A loaded content file by its id, from the game whose context is provided. */
export function content<Value>(id: string): Value {
  const loaded = loadedIn(context())
  if (!loaded || !(id in loaded.files))
    throw new Error(`No content file "${id}" is loaded. Is it listed in automata.json?`)
  return loaded.files[id] as Value
}
