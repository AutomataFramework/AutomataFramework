import { loadedProblems, type Locations } from '../references/loaded.ts'
import type { ZodType } from 'zod'
import { type Problem, type Result, fail, ok } from '../lib/result.ts'
import { isObject } from '../lib/json.ts'
import { type SimulationHost, createSimulationHost } from '../world/host.ts'
import type { ContentKind } from '../kinds/kind.ts'
import { type Kinds, type Registry, readKinds, registrationOf } from '../content-set/registry.ts'
import { readContent } from '../content-set/read.ts'
import { type ContentSet, type DeepReadonly, type Snapshot, snapshotOf, swapContent } from '../content-set/snapshot.ts'
import { type Extension, type LinkCheck, extensionProblems, kindsOf, type Path } from '../kinds/extensions.ts'
import { parseJson } from '../kinds/locate.ts'
import {
  type CheckedManifest,
  type LoadedManifest,
  envelopeSchema,
  loadedManifest,
  manifestKind,
} from '../kinds/manifest.ts'
import { atLine, problem } from '../kinds/problems.ts'
import { notReadable, sayAll } from '../kinds/say.ts'

/** Reads a text resource asynchronously by path. */
export type Read = (path: string) => Promise<string>
/** Groups a game's manifest and content files. */
export type Content = { manifest: LoadedManifest; files: Record<string, unknown> }
/**
 * `extensions`: the descriptors matching the names in automata.json.
 * `kinds`: the framework kinds the caller has (core's own and the shell's), checked beside the game's own. `later`:
 * files that name an episode are read only when `loadEpisode` asks for that episode.
 */
export type LoadOptions = {
  extensions?: readonly Extension[]
  later?: boolean
  /** Inspect files that passed their schemas, even when a link prevents the game from starting. */
  inspect?(content: Content): void
  kinds?: Record<string, ZodType | ContentKind>
  /** Register module kinds after the manifest identifies the game and before checking its content. */
  prepareKinds?(manifest: LoadedManifest): Promise<Record<string, ContentKind>>
}
/** One file as `automata.json` lists it. */
export type Entry = LoadedManifest['content'][number]

/** What one game has loaded, kept in its context, so two games on one page each read and check their own. */
export type Loaded = Content & {
  /** The manifest without what `loadedManifest` fills in, so an edit sees which settings the file has. */
  written: CheckedManifest
  current: Snapshot
  links: readonly LinkCheck[]
  locations: Locations
  kinds: Registry
  /** Each episode's read, once begun: a second ask shares it. A failed read is forgotten, so it can be asked again. */
  episodes: Map<string, Promise<Result<void>>>
  /** The episodes whose files are in. */
  episodesIn: Set<string>
  /** The ids changed by `replaceContent` since `takeReloaded` last took them. */
  reloaded: Set<string>
}
export const loadedKey = Symbol('content')
export const loadedIn = (own: SimulationHost): Loaded | undefined => own.parts.get(loadedKey) as Loaded | undefined

/** The file's own data in its own order, with what a `default` in the game's shape adds behind it. */
function filled(written: unknown, checked: unknown): unknown {
  if (Array.isArray(written) && Array.isArray(checked)) return checked.map((item, at) => filled(written[at], item))
  if (!isObject(written) || !isObject(checked)) return checked
  const known = Object.entries(written).map(([name, value]) => [
    name,
    Object.hasOwn(checked, name) ? filled(value, checked[name]) : value,
  ])
  return {
    ...Object.fromEntries(known),
    ...Object.fromEntries(Object.entries(checked).filter(([name]) => !Object.hasOwn(written, name))),
  }
}

/**
 * The one way a file's text is checked (Pipes and Filters): read it, check its first lines and that they match
 * `automata.json`, then its kind's shape. A game's own kind leaves these lines and `uid` out of its schema.
 * @param text - Source text to parse.
 * @param entry - Manifest entry for the file.
 * @param kinds - Content kinds registered by the game.
 * @param checks - Additional validation checks.
 */
export function checkFile(
  text: string,
  entry: Entry,
  kinds: Kinds | Registry,
  checks: LinkCheck | readonly LinkCheck[] = [],
): Result<unknown> {
  return checkedAt(text, entry, kinds, checks)
}

function checkedAt(
  text: string,
  entry: Entry,
  kinds: Kinds | Registry,
  checks: LinkCheck | readonly LinkCheck[],
  locations?: Locations,
): Result<unknown> {
  const links = 'kind' in checks ? [checks] : checks
  const parsed = parseJson(text)
  if (!parsed.ok) return fail([notReadable(entry.path, parsed.line)])
  const where = { file: entry.path, kind: entry.kind, value: parsed.value, lineOf: parsed.lineOf }
  const source = Object.hasOwn(kinds, entry.kind) ? kinds[entry.kind] : undefined
  const registered = source && registrationOf(entry.kind, source)
  const data =
    isObject(parsed.value) && !('format' in parsed.value)
      ? (registered?.resolve(1, entry.path).fromLegacy?.(parsed.value) ?? parsed.value)
      : parsed.value
  const envelope = envelopeSchema.safeParse(data)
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
  if (!registered) return ok(parsed.value)
  const { format, id: _id, uid: _uid, kind: _kind, ...rest } = envelope.data
  const definition = registered.resolve(format, entry.path)
  if (registered.own) {
    const checked = definition.schema.safeParse(rest)
    if (!checked.success) return fail(sayAll(checked.error.issues, { ...where, shape: registered.shape }))
    const value = filled(parsed.value, checked.data)
    if (isObject(value)) locations?.set(value, parsed.lineOf)
    return ok(value)
  }
  const read = readContent(definition, data, { file: entry.path, shape: registered.shape })
  if (!read.ok) return fail(read.problems.map((found) => atLine(found, parsed.lineOf)))
  const { value } = read
  if (isObject(value)) locations?.set(value, parsed.lineOf)
  if (value instanceof Object) for (const link of links) if (entry.kind === link.kind) link.locate(value, parsed.lineOf)
  return ok(value)
}

/** Reads one listed file and checks it; a file that is not there is blamed on its line in `automata.json`. */
async function readEntry(
  read: Read,
  entry: Entry,
  kinds: Registry,
  listedLine: number,
  links: readonly LinkCheck[],
  locations: Locations,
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
  return checkedAt(text, entry, kinds, links, locations)
}

type ReadManifest = {
  written: CheckedManifest
  manifest: LoadedManifest
  lineOf(path: Path): number
  /** The line that names one of the game's own kinds, also in format 1, which listed them. */
  kindLine(name: string, field: 'kind' | 'path'): number
}
/** Reads and checks `automata.json` itself. */
async function readManifest(read: Read): Promise<Result<ReadManifest>> {
  let text: string
  try {
    text = await read('automata.json')
  } catch {
    return fail([problem('automata.json', 1, 'automata.json is not there.', "Put automata.json in the game's folder.")])
  }
  const parsed = parseJson(text)
  if (!parsed.ok) return fail([notReadable('automata.json', parsed.line)])
  const { value, lineOf } = parsed
  const checked = readContent(manifestKind, value, { file: 'automata.json' })
  if (!checked.ok) return fail(checked.problems.map((found) => atLine(found, lineOf)))
  function kindLine(name: string, field: 'kind' | 'path') {
    const { kinds } = value as { kinds?: unknown }
    if (!Array.isArray(kinds)) return lineOf(['kinds', name])
    return lineOf(['kinds', kinds.findIndex((row) => row.kind === name), field])
  }
  return ok({ written: checked.value, manifest: loadedManifest(checked.value), lineOf, kindLine })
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
  into: SimulationHost = createSimulationHost(),
  options: LoadOptions = {},
): Promise<Result<Content>> {
  const top = await readManifest(read)
  if (!top.ok) return top
  const { written, manifest, lineOf, kindLine } = top.value
  const extensions = options.extensions ?? []
  const listed = extensionProblems(manifest.extensions, extensions, (index) => lineOf(['extensions', index]))
  listed.push(...listProblems(manifest, lineOf))
  if (listed.length > 0) return fail(listed)
  const locations: Locations = new WeakMap()
  const links = extensions.flatMap((one) => one.links ?? [])
  const framework = { ...(await options.prepareKinds?.(manifest)), ...options.kinds, ...kindsOf(extensions) }
  const registry = await readKinds(read, manifest.kinds ?? {}, kindLine, framework)
  if (!registry.ok) return registry
  const kinds = registry.value
  const problems: Problem[] = []
  const files: Record<string, unknown> = {}
  for (const [index, entry] of manifest.content.entries()) {
    if (options.later === true && entry.episode !== undefined) continue
    // oxlint-disable-next-line no-await-in-loop -- one file after another keeps the problems in file order
    const file = await readEntry(read, entry, kinds, lineOf(['content', index, 'path']), links, locations)
    if (file.ok) files[entry.id] = file.value
    else problems.push(...file.problems)
  }
  if (!problems.length) options.inspect?.({ manifest, files })
  problems.push(...loadedProblems(manifest, files, kinds, locations, links))
  problems.push(...episodeProblems(manifest, files, lineOf))
  if (problems.length > 0) return fail(problems)
  const episodesIn = new Set(
    options.later === true
      ? []
      : manifest.content.flatMap((entry) => (entry.episode === undefined ? [] : [entry.episode])),
  )
  const source = { written, manifest, kinds, links, locations }
  const loaded: Loaded = {
    ...source,
    files,
    current: snapshotOf(manifest.content, files, 0, source),
    episodes: new Map(),
    episodesIn,
    reloaded: new Set(),
  }
  for (const episode of episodesIn) loaded.episodes.set(episode, Promise.resolve(ok(undefined)))
  into.parts.set(loadedKey, loaded)
  return ok({ manifest, files })
}

export const loadedOrThrow = (own: SimulationHost): Loaded => {
  const loaded = loadedIn(own)
  if (!loaded) throw new Error('No game is loaded yet: call loadGame first.')
  return loaded
}

export function publish(loaded: Loaded, files: Content['files']): readonly string[] {
  const { written, manifest, kinds, links, locations } = loaded
  const source = { written, manifest, kinds, links, locations }
  const next = snapshotOf(manifest.content, files, loaded.current.revision + 1, source)
  return swapContent(loaded, next)
}

/**
 * Reads the files of one episode, once: a second call reads nothing, and two calls at once share one read. A read
 * that fails is forgotten, so the next call tries again.
 * @param read - Reads content by path.
 * @param episode - Episode identifier.
 * @param own - Host retaining loaded episodes.
 */
export function loadEpisode(read: Read, episode: string, own: SimulationHost): Promise<Result<void>> {
  const loaded = loadedOrThrow(own)
  const begun = loaded.episodes.get(episode)
  if (begun) return begun
  const reading = (async (): Promise<Result<void>> => {
    const problems: Problem[] = []
    const got: Record<string, unknown> = {}
    for (const entry of loaded.manifest.content) {
      if (entry.episode !== episode) continue
      // oxlint-disable-next-line no-await-in-loop -- one file at a time, as the menu reads them
      const file = await readEntry(read, entry, loaded.kinds, 1, loaded.links, loaded.locations)
      if (file.ok) got[entry.id] = file.value
      else problems.push(...file.problems)
    }
    const files = { ...loaded.current.files, ...got }
    problems.push(...loadedProblems(loaded.manifest, files, loaded.kinds, loaded.locations, loaded.links))
    if (problems.length > 0) {
      loaded.episodes.delete(episode)
      return fail(problems)
    }
    publish(loaded, files)
    loaded.episodesIn.add(episode)
    return ok(undefined)
  })()
  loaded.episodes.set(episode, reading)
  return reading
}

/**
 * Whether an episode's files are in (always, for a game loaded without `later`).
 * @param episode - Episode identifier.
 * @param own - Host holding the episode cache.
 */
export const episodeLoaded = (episode: string, own: SimulationHost): boolean =>
  loadedIn(own)?.episodesIn.has(episode) ?? false

/**
 * Takes a changed file into the running game: checked as `loadGame` checks it; when it passes, `content(id)` gives
 * the new value and `takeReloaded` names it; when it fails, nothing changes and the problems come back.
 * @param id - Resource ID to replace.
 * @param text - New file contents.
 * @param own - Host receiving the replacement.
 */
export function replaceContent(id: string, text: string, own: SimulationHost): Result<unknown> {
  const loaded = loadedOrThrow(own)
  const entry = loaded.manifest.content.find((one) => one.id === id)
  if (!entry)
    return fail([
      problem('automata.json', 1, `"${id}" is not a file the game lists.`, `List "${id}" in automata.json first.`),
    ])
  const checked = checkedAt(text, entry, loaded.kinds, loaded.links, loaded.locations)
  if (!checked.ok) return checked
  const files = { ...loaded.current.files, [id]: checked.value }
  const problems = loadedProblems(loaded.manifest, files, loaded.kinds, loaded.locations, loaded.links)
  if (problems.length) return fail(problems)
  publish(loaded, files)
  loaded.reloaded.add(id)
  return checked
}

/**
 * The ids changed since this was last called, and clears them (as `takeCheckpoint` does).
 * @param own - Host tracking content changes.
 */
export function takeReloaded(own: SimulationHost): string[] {
  const loaded = loadedIn(own)
  if (!loaded || loaded.reloaded.size === 0) return []
  const ids = [...loaded.reloaded]
  loaded.reloaded.clear()
  return ids
}

/**
 * Returns the current content of a loaded host.
 * @param own - Host whose content to read.
 */
export function contentSet(own: SimulationHost): ContentSet {
  return loadedOrThrow(own).current
}

/**
 * Looks up a loaded resource by ID and optional kind.
 * @param own - Host holding the resource.
 * @param id - Content identifier.
 * @param kind - Expected resource kind.
 */
export function content<Value>(own: SimulationHost, id: string): Value
export function content<Value>(own: SimulationHost, kind: ContentKind<Value>, id: string): DeepReadonly<Value>
export function content<Value>(own: SimulationHost, ...args: [string] | [ContentKind<Value>, string]): unknown {
  if (args.length === 2) return contentSet(own).get(args[0], args[1])
  const [id] = args
  const loaded = loadedIn(own)
  if (loaded && Object.hasOwn(loaded.current.files, id)) return loaded.current.files[id]
  const entry = loaded?.manifest.content.find((one) => one.id === id)
  if (entry?.episode !== undefined)
    throw new Error(`"${id}" belongs to episode "${entry.episode}", which is not loaded yet.`)
  throw new Error(`No content file "${id}" is loaded. Is it listed in automata.json?`)
}
