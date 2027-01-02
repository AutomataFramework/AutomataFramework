// Runs the unit tests a pull request can break. Every other run, and any doubt about the change, runs the full suite.
// The packages come from the graph the browser selector uses (`scripts/package-graph.ts`).
//
// Usage: node scripts/select-unit-tests.ts --piece K --pieces N   (after `pnpm build`)
//    or: bun scripts/select-unit-tests.ts   (`pnpm test:ci` builds first)
// Environment: GITHUB_EVENT_NAME.
import { execFileSync, spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { isNote, packageOf, reaches, readPackages, readsFile, unitReads, type PackageJson } from './package-graph.ts'
import { suiteDurations } from './test.ts'

export interface Input {
  event: string
  /** How many parents the commit under test has: a pull request's merge commit has two. */
  parents: number
  /** Every file the pull request changes, deleted and renamed paths included. */
  changed: string[]
  /** Every `*.test.ts` file, by its path from the root. */
  files: string[]
  packages: Record<string, PackageJson>
  /** The inputs that could not be read. Any one of them runs everything. */
  errors: string[]
}

export interface Selection {
  mode: 'all' | 'some'
  why: string[]
  /** The chosen test files, sorted. */
  files: string[]
}

/**
 * The packages each root test outside `tests/*.test.ts` checks, in the form of `unitReads`. `'*'` reads every package.
 * An empty row checks only `scripts/` or `tests/`, where any change runs everything. A file with no row always runs.
 */
export const rootReads: Record<string, readonly string[] | '*'> = {
  'tests/architecture/baker-seam.test.ts': ['3d', 'core', 'worlds', 'world-builder', 'rust-baker'],
  'tests/architecture/engine-state.test.ts': ['3d'],
  'tests/architecture/kept-pass-names.test.ts': '*',
  'tests/architecture/no-locked-feature.test.ts': ['3d'],
  'tests/architecture/no-look-locked-modules.test.ts': ['3d'],
  'tests/architecture/ragdoll.test.ts': '*',
  'tests/architecture/ragdoll-clip.test.ts': ['3d', 'physics', 'worlds'],
  'tests/architecture/second-views.test.ts': ['3d'],
  'tests/consumers/bridge.test.ts': '*',
  'tests/consumers/packed.test.ts': [
    'core',
    '2d',
    '3d',
    'extensions',
    'tools/',
    'art',
    'shell',
    'create-automata/template/',
    'create-automata/shared/',
    'create-automata/src/lib/shared.ts',
  ],
  'tests/lib/chromium-3d.test.ts': '*',
  'tests/looks/defaults.test.ts': ['3d', 'examples-3d'],
  'tests/looks/entry.test.ts': ['3d'],
  'tests/looks/look.test.ts': ['sample-3d'],
  'tests/looks/matrix.test.ts': ['3d'],
  'tests/looks/modules.test.ts': ['2d', '3d'],
  'tests/looks/node-import.test.ts': ['create-automata', 'examples-3d', 'sample-3d'],
  'tests/looks/one-look.test.ts': ['examples-3d'],
  'tests/scripts/baked-sky.test.ts': ['art'],
  'tests/scripts/bridge-checklist.test.ts': ['3d', 'create-automata', 'tools'],
  'tests/scripts/bridge-pack.test.ts': ['create-automata/src/lib/tarballs.ts'],
  'tests/scripts/browser-times.test.ts': [],
  'tests/scripts/characterization.test.ts': ['3d', 'examples-3d/'],
  'tests/scripts/check-base-figure-3d.test.ts': ['world-builder'],
  'tests/scripts/check-browser-shards.test.ts': [],
  'tests/scripts/check-commit-authors.test.ts': [],
  'tests/scripts/check-line-budgets.test.ts': ['create-automata', 'shell/package.json'],
  'tests/scripts/check-private-names.test.ts': [],
  'tests/scripts/environment-examples.test.ts': ['world-builder', 'create-automata', 'examples-3d', 'tools'],
  'tests/scripts/figure.test.ts': ['create-automata', 'examples-3d', 'sample-3d', 'tools'],
  'tests/scripts/fresh-agent-report.test.ts': ['tools'],
  'tests/scripts/lint-full-words.test.ts': [],
  'tests/scripts/lint-shaders.test.ts': [],
  'tests/scripts/lint-stores.test.ts': ['core'],
  'tests/scripts/migrate-look-entry.test.ts': ['3d'],
  'tests/scripts/no-growth.test.ts': ['core', '3d', 'world-builder'],
  'tests/scripts/package-graph.test.ts': '*',
  'tests/scripts/prepare-base-figure-3d.test.ts': ['world-builder'],
  'tests/scripts/preview-route.test.ts': '*',
  'tests/scripts/preview.test.ts': ['create-automata', 'examples-3d', 'sample-3d', 'tools'],
  'tests/scripts/publish-preview.test.ts': '*',
  'tests/scripts/rekey-check.test.ts': [],
  'tests/scripts/select-browser-tests.test.ts': '*',
  'tests/scripts/select-unit-tests.test.ts': '*',
  'tests/scripts/test-browser.test.ts': '*',
  'tests/scripts/unify.test.ts': ['3d', 'examples-3d', 'sample-3d', 'create-automata'],
}

/** The notes that tests outside the root guards read, by path or folder, each with the test that reads it. */
export const noteReaders: Record<string, string> = {
  'docs/cheatsheet.md': 'tests/consumers/packed.test.ts',
  'docs/examples/instance-uniforms.md': 'packages/3d/tests/features/materials/instances.test.ts',
  'docs/superpowers/audits/m4a-0-frames/q2/': 'tests/scripts/characterization.test.ts',
  'docs/superpowers/audits/m4b-2-frames/M4B.2i-b/': 'tests/scripts/characterization.test.ts',
  'docs/superpowers/audits/m4b-2-frames/M4B.2g/': 'tests/scripts/baked-sky.test.ts',
  'docs/superpowers/audits/m4b-3-frames/M4B.3e-b/': 'tests/scripts/characterization.test.ts',
  'docs/superpowers/audits/m4b-7-tracing.md': 'packages/3d/tests/skin-eyes.test.ts',
  'docs/superpowers/audits/u2a-frames/moved.md': 'tests/scripts/characterization.test.ts',
  'docs/superpowers/flaky/': 'tests/scripts/select-browser-tests.test.ts',
  'docs/superpowers/specs/2026-12-20-step-23-3d-reset-builders-and-modern-design.md':
    'packages/world-builder/tests/plan.test.ts',
  'docs/superpowers/specs/2026-12-21-step-23-ports-adapters-unified-look-and-seams-design.md':
    'packages/characters/tests/appearance.test.ts',
}

/** Repository-wide guards run even for a documentation-only change. */
export const isGuard = (file: string): boolean =>
  /^tests\/[^/]+\.test\.ts$/.test(file) || file === 'tests/architecture/removed-entries.test.ts'

/** The unit tests a run needs. */
export function select(input: Input): Selection {
  const everything = (why: string[]): Selection => ({ mode: 'all', why, files: input.files.toSorted() })
  if (input.event !== 'pull_request') return everything([`a ${input.event} run tests everything`])
  if (input.errors.length > 0) return everything(input.errors.map((error) => `could not read ${error}`))
  if (input.parents !== 2)
    return everything([`the commit under test has ${input.parents} parent(s), not a pull request's merge of 2`])
  if (input.changed.length === 0) return everything(['nothing in the diff says what to run'])

  const reach = reaches(input.packages)
  const chosen = new Set<string>()
  const why = ['the root guards always run']
  const doubts: string[] = []
  const touched = new Map<string, string[]>()
  for (const file of input.changed) {
    if (isNote(file)) {
      for (const [note, reader] of Object.entries(noteReaders))
        if (file.startsWith(note)) {
          chosen.add(reader)
          why.push(`${file}: read by ${reader}`)
        }
      continue
    }
    const owner = packageOf(file, input.packages)
    if (owner === undefined) doubts.push(`${file} is not in a workspace package and is not a note`)
    else touched.set(owner, [...(touched.get(owner) ?? []), file.slice('packages/'.length)])
  }
  if (doubts.length > 0) return everything(doubts)

  const reads = (entries: readonly string[] | '*' | undefined): boolean =>
    entries === undefined ||
    [...touched.values()].flat().some((file) => entries === '*' || readsFile(entries, file, reach))
  const reached = Object.keys(input.packages).filter((name) => reads([name, ...(unitReads[name] ?? [])]))
  for (const [owner, files] of touched) why.push(`${owner}: ${files.length} changed file(s)`)
  if (touched.size > 0) why.push(`reached packages: ${reached.toSorted().join(', ')}`)
  for (const file of input.files) {
    const owner = packageOf(file, input.packages)
    const runs = owner === undefined ? isGuard(file) || reads(rootReads[file]) : reached.includes(owner)
    if (runs) chosen.add(file)
  }
  const missing = [...chosen].filter((file) => !input.files.includes(file))
  if (missing.length > 0) return everything(missing.map((file) => `${file} is chosen but is not a test file`))
  return { mode: 'some', why, files: [...chosen].toSorted() }
}

interface Shard {
  piece: number
  pieces: number
}

const invalidShard = 'Expected decimal integers with 1 <= --piece <= --pieces.'

function validateShard(piece: number, pieces: number): void {
  if (!Number.isSafeInteger(piece) || !Number.isSafeInteger(pieces) || piece < 1 || piece > pieces)
    throw new Error(invalidShard)
}

export function parseShardArgs(argv: readonly string[]): Shard | undefined {
  if (argv.length === 0) return
  const { values } = parseArgs({
    args: [...argv],
    options: { piece: { type: 'string', multiple: true }, pieces: { type: 'string', multiple: true } },
  })
  if (values.piece?.length !== 1 || values.pieces?.length !== 1)
    throw new Error('Provide --piece and --pieces together, once each.')
  const decimal = /^[1-9]\d*$/
  if (!decimal.test(values.piece[0]!) || !decimal.test(values.pieces[0]!)) throw new Error(invalidShard)
  const piece = Number(values.piece[0])
  const pieces = Number(values.pieces[0])
  validateShard(piece, pieces)
  return { piece, pieces }
}

export function partitionFiles(
  files: readonly string[],
  piece: number,
  pieces: number,
  weights: ReadonlyMap<string, number> = suiteDurations,
): string[] {
  validateShard(piece, pieces)
  const weighted: string[] = []
  const unweighted: string[] = []
  for (const file of files) {
    if ((weights.get(file) ?? 0) > 0) weighted.push(file)
    else unweighted.push(file)
  }

  const buckets: string[][] = Array.from({ length: pieces }, () => [])
  const loads = Array.from({ length: pieces }, () => 0)
  const longestFirst = weighted.toSorted().toSorted((left, right) => weights.get(right)! - weights.get(left)!)
  for (const file of longestFirst) {
    let target = 0
    for (let index = 1; index < pieces; index++) if (loads[index]! < loads[target]!) target = index
    buckets[target]!.push(file)
    loads[target]! += weights.get(file)!
  }

  // Keep adjacent unmeasured tests in a package on different workers.
  unweighted.forEach((file, index) => buckets[index % pieces]!.push(file))
  return buckets[piece - 1]!.toSorted()
}

const folderOf = (file: string): string => /^packages\/[^/]+\/tests\//.exec(file)?.[0] ?? file

/** The chosen files as paths for `bun test`: a package's folder when all its tests are chosen, which keeps this short. */
export function testPaths(chosen: string[], files: string[]): string[] {
  const partial = new Set(files.filter((file) => !chosen.includes(file)).map(folderOf))
  return [...new Set(chosen.map((file) => `./${partial.has(folderOf(file)) ? file : folderOf(file)}`))]
}

/** The readers `gather` calls. Each may throw, which runs everything. */
export interface Readers {
  parents: () => number
  changed: () => string[]
  files: () => string[]
  packages: () => Record<string, PackageJson>
}

export function gather(event: string, readers: Readers): Input {
  const errors: string[] = []
  const attempt = <Value>(name: string, read: () => Value, otherwise: Value): Value => {
    try {
      return read()
    } catch (error) {
      errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`)
      return otherwise
    }
  }
  return {
    event,
    parents: attempt('parents', readers.parents, 0),
    changed: attempt('changed', readers.changed, []),
    files: attempt('files', readers.files, []),
    packages: attempt('packages', readers.packages, {}),
    errors,
  }
}

/** No paths tell test.ts to run everything. An empty piece must skip test.ts entirely. */
export function resolveRunPaths(selection: Selection, input: Input, shard?: Shard): string[] | undefined {
  if (!shard) return selection.mode === 'all' ? [] : testPaths(selection.files, input.files)
  if (input.errors.some((error) => error.startsWith('files:'))) throw new Error('Cannot split an unreadable test list.')
  const files = partitionFiles(selection.files, shard.piece, shard.pieces)
  if (files.length === 0) return
  return files.map((file) => './' + file)
}

if (import.meta.main) {
  const shard = parseShardArgs(process.argv.slice(2))
  const root = join(import.meta.dirname, '..')
  const git = (...args: string[]): string[] =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
  const input = gather(process.env.GITHUB_EVENT_NAME ?? 'unknown', {
    parents: () => (git('rev-list', '--parents', '-n', '1', 'HEAD')[0] ?? '').split(' ').length - 1,
    changed: () => git('diff', '--name-only', '--no-renames', 'HEAD^1', 'HEAD'),
    files: () => git('ls-files', '*.test.ts'),
    packages: () => readPackages(root),
  })
  const selection = select(input)
  const { mode, why, files } = selection
  console.log(`Unit tests: ${mode}, ${files.length} of ${input.files.length} files.`)
  for (const line of why) console.log(`  why: ${line}`)
  if (mode === 'some') for (const file of files.filter((name) => name.startsWith('tests/'))) console.log(`  ${file}`)
  const paths = resolveRunPaths(selection, input, shard)
  if (shard) console.log(`Unit tests (piece ${shard.piece} of ${shard.pieces}): ${paths?.length ?? 0} files.`)
  if (paths === undefined) process.exit(0)
  const { status } = spawnSync(
    process.versions.bun ? process.execPath : 'bun',
    [join(root, 'scripts/test.ts'), ...paths],
    {
      cwd: root,
      stdio: 'inherit',
    },
  )
  process.exit(status ?? 1)
}
