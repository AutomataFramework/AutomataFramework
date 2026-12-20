import type { ZodType } from 'zod'
import { type Problem, type Result, fail, ok } from '../../lib/result.ts'
import { type Context, context } from '../context/context.ts'
import { type Kinds, frameworkKind, readKinds } from './kinds.ts'
import { type Extension, type LinkCheck, extensionProblems, kindsOf, type Path } from '../extensions/extensions.ts'
import { parseJson } from './locate.ts'
import { type LoadedManifest, envelopeSchema, manifestSchema } from '../manifest/manifest.ts'
import { problem } from './problems.ts'
import { notReadable, sayAll } from './say.ts'

export type Read = (path: string) => Promise<string>
export type Content = { manifest: LoadedManifest; files: Record<string, unknown> }
/**
 * `extensions`: the descriptors matching the names in automata.json.
 * `kinds`: the framework kinds the caller has (core's own and the shell's), checked beside the game's own. `later`:
 * files that name an episode are read only when `loadEpisode` asks for that episode.
 */
export type LoadOptions = { extensions?: readonly Extension[]; later?: boolean; kinds?: Record<string, ZodType> }
/** One file as `automata.json` lists it. */
export type Entry = LoadedManifest['content'][number]

/** What one game has loaded, kept in its context, so two games on one page each read and check their own. */
type Loaded = Content & {
  links: readonly LinkCheck[]
  kinds: Kinds
  /** Each episode's read, once begun: a second ask shares it. A failed read is forgotten, so it can be asked again. */
  episodes: Map<string, Promise<Result<void>>>
  /** The episodes whose files are in. */
  episodesIn: Set<string>
  /** The ids changed by `replaceContent` since `takeReloaded` last took them. */
  reloaded: Set<string>
}
const key = Symbol('content')
const loadedIn = (own: Context): Loaded | undefined => own.parts.get(key) as Loaded | undefined

/**
 * The one way a file's text is checked (Pipes and Filters): read it, check its first three lines and that they match
 * `automata.json`, then its kind's shape. A game's own kind leaves the first three lines out of its schema.
 */
export function checkFile(
  text: string,
  entry: Entry,
  kinds: Kinds,
  checks: LinkCheck | readonly LinkCheck[] = [],
): Result<unknown> {
  const links = 'kind' in checks ? [checks] : checks
  const parsed = parseJson(text)
  if (!parsed.ok) return fail([notReadable(entry.path, parsed.line)])
  const where = { file: entry.path, kind: entry.kind, value: parsed.value, lineOf: parsed.lineOf }
  const envelope = envelopeSchema.safeParse(parsed.value)
  if (!envelope.success) return fail(sayAll(envelope.error.issues, where))
  if (envelope.data.id !== entry.id || envelope.data.kind !== entry.kind)
    return fail([
      problem(
        entry.path,
        parsed.lineOf(['id']),
        `${entry.path} says it is "${envelope.data.kind}" "${envelope.data.id}", but automata.json lists it as "${entry.kind}" "${entry.id}".`,
        `Make the "id" and "kind" in ${entry.path} the same as in automata.json.`,
      ),
    ])
  // Own names only: a kind called "constructor" must not find the object's own maker.
  const kind = Object.hasOwn(kinds, entry.kind) ? kinds[entry.kind] : undefined
  if (!kind) return ok(parsed.value)
  const { format: _format, id: _id, kind: _kind, ...rest } = envelope.data
  const checked = kind.check.safeParse(kind.own ? rest : parsed.value)
  if (!checked.success) return fail(sayAll(checked.error.issues, { ...where, shape: kind.shape }))
  if (checked.data instanceof Object)
    for (const link of links) if (entry.kind === link.kind) link.locate(checked.data, parsed.lineOf)
  return ok(kind.own ? parsed.value : checked.data)
}

/** Reads one listed file and checks it; a file that is not there is blamed on its line in `automata.json`. */
async function readEntry(
  read: Read,
  entry: Entry,
  kinds: Kinds,
  listedLine: number,
  links: readonly LinkCheck[],
): Promise<Result<unknown>> {
  let text: string
  try {
    text = await read(entry.path)
  } catch {
    return fail([
      problem(
        'automata.json',
        listedLine,
        `${entry.path} is not there.`,
        `Put ${entry.path} in the game's folder, or take it out of automata.json.`,
      ),
    ])
  }
  return checkFile(text, entry, kinds, links)
}

/** Reads and checks `automata.json` itself. */
async function readManifest(read: Read): Promise<Result<{ manifest: LoadedManifest; lineOf: (path: Path) => number }>> {
  let text: string
  try {
    text = await read('automata.json')
  } catch {
    return fail([problem('automata.json', 1, 'automata.json is not there.', "Put automata.json in the game's folder.")])
  }
  const parsed = parseJson(text)
  if (!parsed.ok) return fail([notReadable('automata.json', parsed.line)])
  const checked = manifestSchema.safeParse(parsed.value)
  if (!checked.success)
    return fail(
      sayAll(checked.error.issues, { file: 'automata.json', kind: 'game', value: parsed.value, lineOf: parsed.lineOf }),
    )
  return ok({ manifest: checked.data, lineOf: parsed.lineOf })
}

/** The mistakes in `automata.json`'s list that no file needs to be read to see. */
function listProblems(manifest: LoadedManifest, lineOf: (path: Path) => number): Problem[] {
  const problems: Problem[] = []
  const seen = new Set<string>()
  for (const [index, entry] of manifest.content.entries()) {
    if (seen.has(entry.id))
      problems.push(
        problem(
          'automata.json',
          lineOf(['content', index, 'id']),
          `The id "${entry.id}" is used twice.`,
          'Give each file its own id.',
        ),
      )
    seen.add(entry.id)
    if (!entry.path.endsWith('.json')) {
      const json = entry.path.replace(/\.[^./]*$/, '') + '.json'
      problems.push(
        problem(
          'automata.json',
          lineOf(['content', index, 'path']),
          `${entry.path} is not a JSON file.`,
          `Write it as JSON, in ${json}.`,
        ),
      )
    }
  }
  return problems
}

/** Each `episode` a file names must be one the game's episodes file has. */
function episodeProblems(
  manifest: LoadedManifest,
  files: Record<string, unknown>,
  lineOf: (path: Path) => number,
): Problem[] {
  const listed = manifest.content.find((entry) => entry.kind === 'episodes')
  const file = listed ? (files[listed.id] as { episodes?: { id: string }[] } | undefined) : undefined
  if (listed && !file) return [] // its own mistake is said already
  const known = new Set(file?.episodes?.map((one) => one.id) ?? [])
  const problems: Problem[] = []
  for (const [index, entry] of manifest.content.entries()) {
    if (entry.episode === undefined) continue
    const line = lineOf(['content', index, 'episode'])
    if (!listed)
      problems.push(
        problem(
          'automata.json',
          line,
          `"${entry.id}" names the episode "${entry.episode}", but the game has no episodes file.`,
          'List an episodes file, or take "episode" out.',
        ),
      )
    else if (!known.has(entry.episode))
      problems.push(
        problem(
          'automata.json',
          line,
          `There is no episode "${entry.episode}" in the episodes file.`,
          'Use an episode the episodes file names.',
        ),
      )
  }
  return problems
}

/**
 * Reads `automata.json`, then the kinds it lists, then every file it lists (with `later`, all but those that name an
 * episode), into `into` (the context provided now, taken before the first wait). A file it does not list is never
 * read.
 */
export async function loadGame(
  read: Read,
  into: Context = context(),
  options: LoadOptions = {},
  builtIn: readonly LinkCheck[] = [],
): Promise<Result<Content>> {
  const top = await readManifest(read)
  if (!top.ok) return top
  const { manifest, lineOf } = top.value
  const extensions = options.extensions ?? []
  const listed = extensionProblems(manifest.extensions, extensions, (index) => lineOf(['extensions', index]))
  listed.push(...listProblems(manifest, lineOf))
  if (listed.length > 0) return fail(listed)
  const links = [...builtIn, ...extensions.flatMap((one) => one.links ?? [])]
  const framework = { ...options.kinds, ...kindsOf(extensions) }
  const own = await readKinds(read, manifest.kinds ?? [], (index, field) => lineOf(['kinds', index, field]), framework)
  if (!own.ok) return own
  const kinds: Kinds = {
    ...Object.fromEntries(Object.entries(framework).map(([name, check]) => [name, frameworkKind(check)])),
    ...own.value,
  }
  const problems: Problem[] = []
  const files: Record<string, unknown> = {}
  for (const [index, entry] of manifest.content.entries()) {
    if (options.later === true && entry.episode !== undefined) continue
    // oxlint-disable-next-line no-await-in-loop -- one file after another keeps the problems in file order
    const file = await readEntry(read, entry, kinds, lineOf(['content', index, 'path']), links)
    if (file.ok) files[entry.id] = file.value
    else problems.push(...file.problems)
  }
  for (const link of links) problems.push(...link.problems({ manifest, files }))
  problems.push(...episodeProblems(manifest, files, lineOf))
  if (problems.length > 0) return fail(problems)
  const episodesIn = new Set(
    options.later === true
      ? []
      : manifest.content.flatMap((entry) => (entry.episode === undefined ? [] : [entry.episode])),
  )
  const loaded: Loaded = { manifest, files, kinds, links, episodes: new Map(), episodesIn, reloaded: new Set() }
  for (const episode of episodesIn) loaded.episodes.set(episode, Promise.resolve(ok(undefined)))
  into.parts.set(key, loaded)
  return ok({ manifest, files })
}

const loadedOrThrow = (own: Context): Loaded => {
  const loaded = loadedIn(own)
  if (!loaded) throw new Error('No game is loaded yet: call loadGame first.')
  return loaded
}

/**
 * Reads the files of one episode, once: a second call reads nothing, and two calls at once share one read. A read
 * that fails is forgotten, so the next call tries again.
 */
export function loadEpisode(read: Read, episode: string, own: Context = context()): Promise<Result<void>> {
  const loaded = loadedOrThrow(own)
  const begun = loaded.episodes.get(episode)
  if (begun) return begun
  const reading = (async (): Promise<Result<void>> => {
    const problems: Problem[] = []
    const got: Record<string, unknown> = {}
    for (const entry of loaded.manifest.content) {
      if (entry.episode !== episode) continue
      // oxlint-disable-next-line no-await-in-loop -- one file at a time, as the menu reads them
      const file = await readEntry(read, entry, loaded.kinds, 1, loaded.links)
      if (file.ok) got[entry.id] = file.value
      else problems.push(...file.problems)
    }
    for (const link of loaded.links)
      problems.push(...link.problems({ manifest: loaded.manifest, files: { ...loaded.files, ...got } }))
    if (problems.length > 0) {
      loaded.episodes.delete(episode)
      return fail(problems)
    }
    Object.assign(loaded.files, got)
    loaded.episodesIn.add(episode)
    return ok(undefined)
  })()
  loaded.episodes.set(episode, reading)
  return reading
}

/** Whether an episode's files are in (always, for a game loaded without `later`). */
export const episodeLoaded = (episode: string, own: Context = context()): boolean =>
  loadedIn(own)?.episodesIn.has(episode) ?? false

/**
 * Takes a changed file into the running game: checked as `loadGame` checks it; when it passes, `content(id)` gives
 * the new value and `takeReloaded` names it; when it fails, nothing changes and the problems come back.
 */
export function replaceContent(id: string, text: string, own: Context = context()): Result<unknown> {
  const loaded = loadedOrThrow(own)
  const entry = loaded.manifest.content.find((one) => one.id === id)
  if (!entry)
    return fail([
      problem('automata.json', 1, `"${id}" is not a file the game lists.`, `List "${id}" in automata.json first.`),
    ])
  const checked = checkFile(text, entry, loaded.kinds, loaded.links)
  if (!checked.ok) return checked
  for (const link of loaded.links) {
    const problems = link.problems({
      manifest: loaded.manifest,
      files: { ...loaded.files, [id]: checked.value },
    })
    if (problems.length) return fail(problems)
  }
  loaded.files[id] = checked.value
  loaded.reloaded.add(id)
  return checked
}

/** The ids changed since this was last called, and clears them (as `takeCheckpoint` does). */
export function takeReloaded(own: Context = context()): string[] {
  const loaded = loadedIn(own)
  if (!loaded || loaded.reloaded.size === 0) return []
  const ids = [...loaded.reloaded]
  loaded.reloaded.clear()
  return ids
}

/** A loaded content file by its id, from the game whose context is provided. */
export function content<Value>(id: string): Value {
  const loaded = loadedIn(context())
  if (loaded && id in loaded.files) return loaded.files[id] as Value
  const entry = loaded?.manifest.content.find((one) => one.id === id)
  if (entry?.episode !== undefined)
    throw new Error(`"${id}" belongs to episode "${entry.episode}", which is not loaded yet.`)
  throw new Error(`No content file "${id}" is loaded. Is it listed in automata.json?`)
}
