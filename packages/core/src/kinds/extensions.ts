import type { ZodType } from 'zod'
import type { Problem } from '../lib/result.ts'
import type { ContentKind } from './kind.ts'
import type { ContentProblem } from './problems.ts'
import type { Manifest, LoadedManifest } from './manifest.ts'

/** Locates a value by property names and array indices. */
export type Path = (string | number)[]
/** One opt-in set of game pieces. Plain data and pure functions: no page, no Svelte, nothing kept between games. */
export type Extension = {
  name: string
  needs?: readonly string[]
  offers?: { shaders?: readonly string[] }
  kinds?: Readonly<Record<string, ZodType | ContentKind>>
  links?: readonly LinkCheck[]
  actions?: Readonly<Record<string, ZodType>>
  prefixes?: readonly string[]
  facts?: readonly string[]
  hudItems?: Readonly<Record<string, ZodType>>
  tabs?: Readonly<Record<string, ZodType>>
  shows?: { on?: readonly string[]; when?: readonly string[] }
  check?: {
    warnings?(files: readonly ListedFile[], warn: (message: string) => void): void
    files?(files: readonly ListedFile[], manifest: Manifest): PlacedProblem[]
    action?(name: string, params: Record<string, unknown>, files: readonly ListedFile[]): PlacedProblem[]
    customActions?(file: ListedFile): Iterable<{ path: Path; action: { name: string; params?: unknown } }>
    /** The names of the triggers that the pieces of a file fire. */
    triggers?(file: ListedFile): Iterable<string>
    messages?(
      file: ListedFile,
      written: ReadonlySet<string>,
      language: string,
      translations?: ReadonlyMap<string, string>,
    ): PlacedProblem[]
    words?(file: ListedFile): Iterable<string>
  }
}
/** Describes a file listed for loading. */
export type ListedFile = { path: string; kind: string; value: unknown }
/** A content problem whose path has only keys and indexes, so its line in the text can be looked up. */
export type PlacedProblem = ContentProblem & { path: Path }

/** A check across files, with the lines it found. */
export type LinkCheck = {
  kind: string
  locate(file: object, lineOf: (path: Path) => number): void
  problems(content: { manifest: LoadedManifest; files: Record<string, unknown> }): Problem[]
}

/**
 * Collects content kinds supplied by extensions.
 * @param extensions - Installed extensions to inspect.
 */
export function kindsOf(extensions: readonly Extension[]): Record<string, ZodType | ContentKind> {
  const kinds = new Map<string, ZodType | ContentKind>()
  for (const extension of extensions)
    for (const [name, schema] of Object.entries(extension.kinds ?? {})) {
      if (kinds.has(name)) throw new Error(`Two extensions define the "${name}" kind.`)
      kinds.set(name, schema)
    }
  return Object.fromEntries(kinds)
}

/**
 * Formats instructions for enabling an extension in the manifest.
 * @param name - Missing extension name.
 */
export const addExtensionMessage = (name: string) => `Add "${name}" to "extensions" in automata.json.`

/**
 * Compares declared extensions with those provided by the game.
 * @param listed - Names in the manifest.
 * @param given - Extensions supplied at startup.
 * @param lineOf - Maps a manifest index to a source line.
 */
export function extensionProblems(
  listed: readonly string[],
  given: readonly Extension[],
  lineOf: (index: number) => number,
): Problem[] {
  const problems: Problem[] = []
  function report(index: number, message: string, fix: string) {
    problems.push({ file: 'automata.json', line: lineOf(index), message, fix })
  }
  for (const [index, name] of listed.entries()) {
    if (name.startsWith('!')) continue
    const extension = given.find((one) => one.name === name)
    if (!extension) report(index, `"${name}" was listed but not supplied.`, `Pass "${name}" to loadGame in extensions.`)
    for (const need of extension?.needs ?? [])
      if (!listed.includes(need)) report(index, `"${name}" needs "${need}".`, addExtensionMessage(need))
  }
  for (const [index, { name }] of given.entries()) {
    const at = listed.indexOf(name)
    if (at < 0) report(at, `"${name}" was supplied but not listed.`, addExtensionMessage(name))
    else if (given.findIndex((one) => one.name === name) !== index)
      report(at, `"${name}" was supplied twice.`, 'Pass each extension once.')
  }
  return problems
}
