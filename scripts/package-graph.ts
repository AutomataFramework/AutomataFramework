// Which package reaches which, for every selector that sizes a CI run: `select-browser-tests.ts` for the browser
// specs and `select-unit-tests.ts` for the unit tests. `tests/sized-runs.test.ts` keeps both tables honest.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface PackageJson {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

/**
 * The packages whose browser specs draw 3D. GitHub's runners have no GPU, so CI leaves them out and
 * `pnpm test:browser:3d` runs them locally (owner, 2026-12-23). Once a GPU runner exists, remove this list and
 * `--exclude-3d` from `ci.yml`.
 */
export const localBrowser3DPackages = ['examples-3d', '3d', 'sample-3d', 'worlds', 'physics', 'characters'] as const

const packagesFolder = 'packages/'
const scope = '@automataframework/'

/**
 * What a package reaches without listing it. The tools tests build games with the shell's `buildGame`, which reads
 * core, 2d and shell from `src/`, read create-automata's template, and the newcomer journey packs those packages.
 * `tests/sized-runs.test.ts` fails when a package names one it does not reach by this table and its `package.json`.
 */
export const writtenReach: Record<string, string[]> = {
  'sample-3d': ['shell'], // The journey imports the shell's build and serve helpers.
  'examples-3d': ['characters', 'world-builder', 'worlds', 'extensions', 'physics'],
  '3d': ['core', 'shell', 'physics', 'base-figures', 'world-builder'],
  physics: ['core', '3d'],
  // The choose-a-look journey replays Lantern Yard through both public adapters.
  tools: [
    'sample-3d',
    '2d',
    '3d',
    'world-builder',
    'characters',
    'shell',
    'create-automata',
    'extensions',
    'physics',
    'worlds',
  ],
  // The shell points game authors to the UI entry for each missing piece.
  shell: ['extensions'],
}

/**
 * What only a package's `*.test.ts` files read, beyond `writtenReach`. Nothing imports a test, so these edges stop at
 * the package that has them: in `writtenReach` they would add browser specs that cannot break. A package name stands
 * for that package and all it reaches; a path stands for the files under it alone.
 */
export const unitReads: Record<string, string[]> = {
  '2d': ['extensions'],
  '3d': ['tools', 'examples-3d/', 'create-automata/template-3d/'],
  art: ['examples-3d/'],
  'base-figures': ['world-builder'],
  'world-builder': ['worlds', 'examples-3d/'],
  characters: ['cloth', 'examples-3d/'],
  cloth: ['characters', 'tools', 'examples-3d/', 'create-automata/template-3d/'],
  // The external extension used by these three unit suites registers a figure deformer.
  core: ['tools/', '3d'],
  extensions: ['3d'],
  'create-automata': ['tools'],
  physics: ['create-automata'],
  shell: ['create-automata/template/', 'tools/src/check-look/', '3d'],
  tools: ['examples-3d/'],
  worlds: ['tools'],
}

/** Every package each package reaches, itself included: its workspace dependencies, theirs, and the written row. */
export function reaches(packages: Record<string, PackageJson>): Map<string, Set<string>> {
  const folderOf = new Map(Object.entries(packages).map(([folder, json]) => [json.name ?? '', folder]))
  const direct = new Map<string, string[]>()
  for (const [folder, json] of Object.entries(packages)) {
    const names = Object.keys({ ...json.dependencies, ...json.devDependencies, ...json.peerDependencies })
    const listed = names
      .filter((name) => name.startsWith(scope))
      .map((name) => folderOf.get(name) ?? name.slice(scope.length))
    direct.set(folder, [...listed, ...(writtenReach[folder] ?? [])])
  }
  const result = new Map<string, Set<string>>()
  for (const folder of Object.keys(packages)) {
    const seen = new Set<string>()
    const walk = (name: string): void => {
      if (seen.has(name)) return
      seen.add(name)
      for (const next of direct.get(name) ?? []) walk(next)
    }
    walk(folder)
    result.set(folder, seen)
  }
  return result
}

/** For each package, every package that reaches it, itself included. */
export function reachedBy(packages: Record<string, PackageJson>): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>(Object.keys(packages).map((folder) => [folder, new Set<string>()]))
  for (const [from, targets] of reaches(packages)) for (const target of targets) result.get(target)?.add(from)
  return result
}

/** Whether a row of `unitReads` entries covers a file, given relative to `packages/`. */
export function readsFile(entries: readonly string[], file: string, reach: Map<string, Set<string>>): boolean {
  const owner = file.split('/')[0] ?? ''
  return entries.some((entry) =>
    entry.includes('/') ? file.startsWith(entry) : entry === owner || (reach.get(entry)?.has(owner) ?? false),
  )
}

/** Each workspace package's `package.json`, by folder name under `packages/`. */
export function readPackages(root = '.'): Record<string, PackageJson> {
  const folder = join(root, 'packages')
  return Object.fromEntries(
    readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => [entry.name, JSON.parse(readFileSync(join(folder, entry.name, 'package.json'), 'utf8'))]),
  )
}

/** A note no build or browser test reads. `tests/changelog.test.ts` reads the changelog, and that root guard always runs. */
export const isNote = (file: string): boolean => /^(?:CLAUDE\.md|CHANGELOG\.md|docs\/.+\.md)$/.test(file)

/** The workspace package a file is inside, or undefined for a file outside every one. */
export function packageOf(file: string, packages: Record<string, PackageJson>): string | undefined {
  if (!file.startsWith(packagesFolder)) return undefined
  const [name = '', ...rest] = file.slice(packagesFolder.length).split('/')
  return Object.hasOwn(packages, name) && rest.length > 0 ? name : undefined
}

export type ChangedFile =
  { kind: 'all'; why: string } | { kind: 'reach'; name: string } | { kind: 'spec' } | { kind: 'unit' }

/** What one changed file asks of the browser tests (rules 3 to 6 of the sized runs design), or null for a note. */
export function classifyChangedFile(file: string, packages: Record<string, PackageJson>): ChangedFile | null {
  if (isNote(file)) return null
  if (!file.startsWith(packagesFolder)) return { kind: 'all', why: `${file} is outside packages/ and is not a note` }
  const name = packageOf(file, packages)
  if (name === undefined) return { kind: 'all', why: `${file} is not in a workspace package` }
  // Each example is a game in a folder of its own, laid out like a package with content, messages and a page.
  const isExample = name === 'examples-3d'
  const rest = file
    .slice(packagesFolder.length)
    .split('/')
    .slice(isExample ? 2 : 1)
  const inner = rest.join('/')
  if (isExample && /^(?:(?:public|messages)\/|[^/]+\.(?:ts|html)$)/.test(inner)) return { kind: 'reach', name }
  if (rest[0] === 'src' && rest.length > 1) return { kind: 'reach', name }
  if (rest[0] === 'tests' && inner.endsWith('.ts') && !rest.includes('fixtures')) {
    if (inner.endsWith('.spec.ts')) return { kind: 'spec' }
    if (inner.endsWith('.test.ts')) return { kind: 'unit' }
    return { kind: 'reach', name }
  }
  return { kind: 'all', why: `${file} is neither source nor a test helper, so its reach is unknown` }
}
