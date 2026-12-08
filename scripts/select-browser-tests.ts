// Chooses which browser tests a CI run needs and splits them into even pieces
// (`docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`). The diff decides, any doubt runs everything, and
// `main` and the merge queue always run everything. It reads two graphs, never Graphify: Playwright's own import graph
// (`--only-changed`), and the workspace's `package.json` edges plus one written row for the tools tests, which build
// games out of other packages without listing them.
//
// `select` is a pure function. The command line around it reads git, Playwright and the files, and writes this piece's
// list. Every input is fixed by the commit, so all pieces reach the same manifest; `check-browser-shards` compares them.
//
// Usage: node scripts/select-browser-tests.ts --piece <n> [--pieces 6] [--reports reports] [--lists selected]
// Environment: GITHUB_EVENT_NAME, BROWSER_TIMES (the recorded times as JSON, or empty), GITHUB_OUTPUT.
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** One spec file on one Playwright project. `file` is relative to the config's `testDir`, `packages/`. */
export interface Pair {
  project: string
  file: string
}

export interface PackageJson {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

export interface Input {
  event: string
  /** How many parents the commit under test has: a pull request's merge commit has two. */
  parents: number
  /** Every file the pull request changes, deleted and renamed paths included. */
  changed: string[]
  /** Every test pair Playwright lists. */
  pairs: Pair[]
  /** The pairs Playwright's own `--only-changed` reaches. */
  onlyChanged: Pair[]
  /** Each workspace package's `package.json`, by folder name under `packages/`. */
  packages: Record<string, PackageJson>
  /** Milliseconds each pair took on `main`, by `pairKey`. */
  times: Record<string, number>
  /** The inputs that could not be read. Any one of them runs everything. */
  errors: string[]
  pieces: number
}

export interface Manifest {
  mode: 'all' | 'some' | 'none'
  why: string[]
  /** The chosen pairs, by `pairKey`, sorted. */
  pairs: string[]
  /** The chosen pairs split into even pieces; a piece can be empty. */
  pieces: string[][]
}

/** A pair as Playwright's `--test-list` file names it. */
export const pairKey = (pair: Pair): string => `[${pair.project}] › ${pair.file}`

const testDir = 'packages/'
const scope = '@automataframework/'

/**
 * What a package reaches without listing it. The tools tests build games with the shell's `buildGame`, which reads
 * core, 2d and shell from `src/`, read create-automata's template, and the newcomer journey packs those packages.
 * `tests/sized-runs.test.ts` fails when a package names one it does not reach by this table and its `package.json`.
 */
export const writtenReach: Record<string, string[]> = { tools: ['2d', 'shell', 'create-automata'] }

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

/**
 * Spec files that must not share the machine: each piece runs them after the others, one at a time. Each names its
 * record in `docs/superpowers/flaky/`. A file goes here only when two workers shake a test that measures real time
 * (the design's "If two workers shake a test", step 2), and leaves once the test no longer does.
 */
export const alone: Record<string, string> = {
  'shell/tests/journeys/menus.spec.ts': '2026-12-08-menus-stick-resume-two-workers.md',
}

const isAlone = (key: string): boolean => (key.split(' › ')[1] ?? '') in alone

/** A piece's pairs split into those run two at a time and those run alone, every profile of an alone file alone. */
export function splitAlone(keys: string[]): { together: string[]; alone: string[] } {
  return { together: keys.filter((key) => !isAlone(key)), alone: keys.filter(isAlone) }
}

const median = (values: number[]): number => {
  const sorted = [...values].toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

/**
 * Splits pairs into `count` even pieces: longest first, each into the lightest piece, ties by name and then by the
 * lower piece, so every machine gets the same answer. A pair with no recorded time weighs the median of the known
 * ones; with no times at all every pair weighs the same.
 */
export function pack(pairs: string[], times: Record<string, number>, count: number): string[][] {
  const timeOf = (key: string): number | undefined => {
    const time = times[key]
    return typeof time === 'number' && Number.isFinite(time) ? time : undefined
  }
  const known = pairs.map(timeOf).filter((time): time is number => time !== undefined)
  const fallback = known.length > 0 ? median(known) : 1
  const weighed = [...new Set(pairs)]
    .map((key) => ({ key, weight: timeOf(key) ?? fallback }))
    .toSorted((a, b) => b.weight - a.weight || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  const pieces = Array.from({ length: count }, () => ({ keys: [] as string[], load: 0 }))
  for (const { key, weight } of weighed) {
    let lightest = pieces[0]
    for (const piece of pieces) if (lightest === undefined || piece.load < lightest.load) lightest = piece
    if (lightest === undefined) break
    lightest.keys.push(key)
    lightest.load += weight
  }
  return pieces.map((piece) => piece.keys.toSorted())
}

const isNote = (file: string): boolean => /^(CLAUDE\.md|docs\/.+\.md)$/.test(file)

type Reason = { kind: 'all'; why: string } | { kind: 'reach'; name: string } | { kind: 'spec' } | { kind: 'unit' }

/** What one changed file asks for (rules 3 to 6 of the design). */
function classify(file: string, packages: Record<string, PackageJson>): Reason | null {
  if (isNote(file)) return null
  if (!file.startsWith(testDir)) return { kind: 'all', why: `${file} is outside packages/ and is not a note` }
  const [name = '', ...rest] = file.slice(testDir.length).split('/')
  if (!(name in packages)) return { kind: 'all', why: `${file} is not in a workspace package` }
  const inner = rest.join('/')
  if (rest[0] === 'src' && rest.length > 1) return { kind: 'reach', name }
  if (rest[0] === 'tests' && inner.endsWith('.ts') && !rest.includes('fixtures')) {
    if (inner.endsWith('.spec.ts')) return { kind: 'spec' }
    if (inner.endsWith('.test.ts')) return { kind: 'unit' }
    return { kind: 'reach', name }
  }
  return { kind: 'all', why: `${file} is neither source nor a test helper, so its reach is unknown` }
}

/** The browser tests a run needs, and its pieces. First match wins, as the design's rules list them. */
export function select(input: Input): Manifest {
  const allKeys = [...new Set(input.pairs.map(pairKey))].toSorted()
  const everything = (why: string[]): Manifest => ({
    mode: 'all',
    why,
    pairs: allKeys,
    pieces: pack(allKeys, input.times, input.pieces),
  })

  if (input.event !== 'pull_request') return everything([`a ${input.event} run tests everything`])
  if (input.errors.length > 0) return everything(input.errors.map((error) => `could not read ${error}`))
  if (input.parents !== 2)
    return everything([`the commit under test has ${input.parents} parent(s), not a pull request's merge of 2`])

  const reachers = reachedBy(input.packages)
  const chosen = new Set<string>()
  const why: string[] = []
  const doubts: string[] = []
  let unitFired = false
  for (const file of input.changed) {
    const reason = classify(file, input.packages)
    if (reason === null) continue
    if (reason.kind === 'all') doubts.push(reason.why)
    else if (reason.kind === 'unit') {
      unitFired = true
      why.push(`${file}: a unit test, run by bun test, no browser test`)
    } else if (reason.kind === 'spec') {
      const relative = file.slice(testDir.length)
      const found = input.pairs.filter((pair) => pair.file === relative)
      for (const pair of found) chosen.add(pairKey(pair))
      why.push(`${file}: itself, on ${found.length} profile(s)`)
    } else {
      const by = [...(reachers.get(reason.name) ?? [reason.name])].toSorted()
      const found = input.pairs.filter((pair) => by.includes(pair.file.split('/')[0] ?? ''))
      // A code change whose own reach finds no browser test is a doubt, whatever the other changes choose.
      if (found.length === 0) doubts.push(`${file}: ${reason.name} code reaches no browser test`)
      for (const pair of found) chosen.add(pairKey(pair))
      why.push(`${file}: ${reason.name} code, reached by the specs of ${by.join(', ')}`)
    }
  }
  if (doubts.length > 0) return everything(doubts)

  const known = new Set(allKeys)
  const added = input.onlyChanged.map(pairKey).filter((key) => known.has(key) && !chosen.has(key))
  for (const key of added) chosen.add(key)
  if (added.length > 0) why.push(`Playwright's import graph adds ${added.length} more pair(s)`)

  if (chosen.size === 0) {
    if (unitFired) return { mode: 'none', why, pairs: [], pieces: pack([], {}, input.pieces) }
    return everything(['nothing in the diff says what to run'])
  }
  const pairs = [...chosen].toSorted()
  return { mode: 'some', why, pairs, pieces: pack(pairs, input.times, input.pieces) }
}

/** The readers `gather` calls. Each may throw. */
export interface Readers {
  event: () => string
  parents: () => number
  changed: () => string[]
  pairs: () => Pair[]
  onlyChanged: () => Pair[]
  packages: () => Record<string, PackageJson>
  times: () => Record<string, number>
}

/**
 * Reads every input. A reader that throws is named in `errors`, which runs everything. The test list is the one input
 * nothing can stand in for: without it there is nothing to run, so its error is thrown and the piece fails.
 */
export function gather(readers: Readers, pieces: number): Input {
  const errors: string[] = []
  const attempt = <Value>(name: string, read: () => Value, otherwise: Value): Value => {
    try {
      return read()
    } catch (error) {
      errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`)
      return otherwise
    }
  }
  const event = attempt('event', readers.event, 'unknown')
  const pairs = readers.pairs()
  // Only a pull request is sized, so other runs skip the git and Playwright reads they would not use.
  const sized = event === 'pull_request'
  return {
    event,
    parents: sized ? attempt('parents', readers.parents, 0) : 0,
    changed: sized ? attempt('changed', readers.changed, []) : [],
    pairs,
    onlyChanged: sized ? attempt('onlyChanged', readers.onlyChanged, []) : [],
    packages: attempt('packages', readers.packages, {}),
    times: attempt('times', readers.times, {}),
    errors,
    pieces,
  }
}

interface ReportSuite {
  specs?: { file: string; tests: { projectName: string }[] }[]
  suites?: ReportSuite[]
}

/** The pairs in a Playwright JSON report. */
export function reportPairs(report: { suites?: ReportSuite[] }): Pair[] {
  const found = new Map<string, Pair>()
  const walk = (suite: ReportSuite): void => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const pair = { project: test.projectName, file: spec.file }
        found.set(pairKey(pair), pair)
      }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const suite of report.suites ?? []) walk(suite)
  return [...found.values()]
}

/** A Playwright JSON report of no tests, for a piece with nothing to run. */
export const emptyReport = '{"suites":[]}\n'

function playwrightList(extra: string[]): Pair[] {
  // The JSON goes to stdout only when no output file is named.
  const env = { ...process.env }
  delete env.PLAYWRIGHT_JSON_OUTPUT_FILE
  const out = execFileSync('pnpm', ['exec', 'playwright', 'test', '--list', '--reporter=json', ...extra], {
    encoding: 'utf8',
    env,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const report = JSON.parse(out) as { suites?: ReportSuite[]; errors?: unknown[] }
  if ((report.errors ?? []).length > 0) throw new Error(`playwright --list ${extra.join(' ')} reported errors`)
  return reportPairs(report)
}

const lines = (keys: string[]): string => keys.map((key) => `${key}\n`).join('')

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim()

function option(args: string[], name: string, otherwise?: string): string {
  const at = args.indexOf(name)
  const value = at >= 0 ? args[at + 1] : otherwise
  if (value === undefined) throw new Error(`missing ${name}`)
  return value
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const piece = Number(option(args, '--piece'))
  const count = Number(option(args, '--pieces', '6'))
  const reportsDir = option(args, '--reports', 'reports')
  const listsDir = option(args, '--lists', 'selected')
  if (!Number.isInteger(piece) || !Number.isInteger(count) || piece < 1 || piece > count)
    throw new Error(`--piece ${piece} is not one of 1 to ${count}`)

  const input = gather(
    {
      event: () => process.env.GITHUB_EVENT_NAME ?? 'unknown',
      parents: () => git('rev-list', '--parents', '-n', '1', 'HEAD').split(/\s+/).length - 1,
      changed: () => git('diff', '--name-only', '--no-renames', 'HEAD^1', 'HEAD').split('\n').filter(Boolean),
      pairs: () => playwrightList([]),
      onlyChanged: () => playwrightList(['--only-changed=HEAD^1']),
      packages: () =>
        Object.fromEntries(
          readdirSync('packages', { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => [
              entry.name,
              JSON.parse(readFileSync(join('packages', entry.name, 'package.json'), 'utf8')),
            ]),
        ),
      times: () => {
        const text = process.env.BROWSER_TIMES?.trim() ?? ''
        return text === '' ? {} : (JSON.parse(text) as Record<string, number>)
      },
    },
    count,
  )
  const manifest = select(input)
  const mine = manifest.pieces[piece - 1] ?? []
  const { together, alone: lone } = splitAlone(mine)

  mkdirSync(reportsDir, { recursive: true })
  mkdirSync(listsDir, { recursive: true })
  writeFileSync(join(reportsDir, `manifest-${piece}.json`), `${JSON.stringify(manifest, null, 2)}\n`)
  writeFileSync(join(listsDir, 'piece.txt'), lines(together))
  writeFileSync(join(listsDir, 'alone.txt'), lines(lone))
  writeFileSync(join(listsDir, 'all.txt'), lines(manifest.pairs))
  // A list with nothing in it calls no Playwright, so its report is written here; `browser-all` always finds twelve.
  if (together.length === 0) writeFileSync(join(reportsDir, `piece-${piece}.json`), emptyReport)
  if (lone.length === 0) writeFileSync(join(reportsDir, `piece-${piece}-alone.json`), emptyReport)
  // With nothing chosen, piece 1's list of every chosen test is empty too.
  const list = piece === 1 && manifest.mode !== 'none'
  if (piece === 1 && !list) writeFileSync(join(reportsDir, 'list.json'), emptyReport)
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `run=${together.length > 0}\nalone=${lone.length > 0}\nlist=${list}\nmode=${manifest.mode}\n`,
    )

  console.log(`Mode: ${manifest.mode}, ${manifest.pairs.length} of ${input.pairs.length} pairs chosen.`)
  for (const line of manifest.why) console.log(`  why: ${line}`)
  console.log(`Piece ${piece} of ${count} runs ${together.length} pair(s) two at a time:`)
  for (const key of together) console.log(`  ${key}`)
  console.log(`then ${lone.length} pair(s) alone:`)
  for (const key of lone) console.log(`  ${key}`)
}
