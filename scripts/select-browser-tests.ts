// CI splits the full suite on every push to main. Only an explicit pull_request input uses the diff selector.
// See docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md for the optional selection algorithm.
//
// `select` is a pure function. The command line around it reads git, Playwright and the files, and writes this piece's
// list. Every input is fixed by the commit, so all pieces reach the same manifest; `check-browser-shards` compares them.
//
// Usage: node scripts/select-browser-tests.ts --piece <n> [--pieces 6] [--workers 2] [--reports reports] [--lists selected]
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
  /** The Playwright workers each piece runs; `defaultWorkers` when not given. */
  workers?: number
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
export const writtenReach: Record<string, string[]> = {
  'sample-3d': ['shell'], // The journey imports the shell's build and serve helpers.
  'examples-3d': ['characters-3d', 'build-3d', 'worlds', 'extensions', 'physics'],
  'modern-3d': ['base-3d', 'build-3d'], // Browser fixtures load both figures and compile a sector.
  'vintage-3d': ['base-3d', 'build-3d'], // Browser fixtures load both figures and compile a sector.
  '3d': ['core', 'shell', 'physics'],
  physics: ['core', '3d'],
  // The choose-a-look journey replays Lantern Yard through both public adapters.
  tools: [
    'sample-3d',
    'modern-3d',
    'vintage-3d',
    '2d',
    '3d',
    'build-3d',
    'characters-3d',
    'shell',
    'create-automata',
    'extensions',
    'physics',
    'worlds',
  ],
  // The shell points game authors to the UI entry for each missing piece.
  shell: ['extensions'],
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

const swiftShaderRecord = '2026-12-22-swiftshader-3d-two-workers.md'

/**
 * Spec files that must not share the machine: each piece runs them after the others, one at a time. Each names its
 * record in `docs/superpowers/flaky/`. Remove it once the timing or rendering contention no longer applies.
 */
export const alone: Record<string, string> = {
  'examples-3d/camera/tests/camera.spec.ts': swiftShaderRecord,
  'examples-3d/camera/tests/controls.spec.ts': swiftShaderRecord,
  'examples-3d/capsule/tests/replay.spec.ts': swiftShaderRecord,
  'examples-3d/figure/tests/figure.spec.ts': swiftShaderRecord,
  'examples-3d/looks/tests/looks.spec.ts': swiftShaderRecord,
  'examples-3d/looks/tests/presets.spec.ts': swiftShaderRecord,
  'examples-3d/modern/tests/modern.spec.ts': swiftShaderRecord,
  'examples-3d/modern/tests/switch.spec.ts': swiftShaderRecord,
  'examples-3d/orbit/tests/orbit.spec.ts': swiftShaderRecord,
  'examples-3d/orbit/tests/rendering.spec.ts': swiftShaderRecord,
  'examples-3d/physics/tests/physics.spec.ts': swiftShaderRecord,
  'examples-3d/pose/tests/pose.spec.ts': swiftShaderRecord,
  'examples-3d/pose/tests/reach.spec.ts': swiftShaderRecord,
  'examples-3d/props/tests/props.spec.ts': swiftShaderRecord,
  'examples-3d/sectors/tests/sectors.spec.ts': swiftShaderRecord,
  'examples-3d/troupe/tests/troupe.spec.ts': swiftShaderRecord,
  'examples-3d/world/tests/world.spec.ts': swiftShaderRecord,
  'vintage-3d/tests/vintage-lights-shadows.spec.ts': swiftShaderRecord,
  'vintage-3d/tests/vintage-surfaces.spec.ts': swiftShaderRecord,
  'shell/tests/journeys/characterization.spec.ts': '2026-12-22-characterization-times.md',
  'shell/tests/journeys/menus.spec.ts': '2026-12-08-menus-stick-resume-two-workers.md',
  'shell/tests/journeys/online.spec.ts': '2026-12-19-online-o7-two-workers.md',
}

const isAlone = (key: string): boolean => (key.split(' › ')[1] ?? '') in alone

/** A piece's pairs split into those run two at a time and those run alone, every profile of an alone file alone. */
export function splitAlone(keys: string[]): { together: string[]; alone: string[] } {
  return { together: keys.filter((key) => !isAlone(key)), alone: keys.filter(isAlone) }
}

/**
 * About the 90th percentile of `values`: the value at place floor(0.9 n) when sorted, one place above the nearest
 * rank when 0.9 n is whole. A pair with no recorded time is a spec `main` has not run yet, usually a new and long one:
 * weighed as the median, new specs were packed together beside a long one and ran a piece past its time (owner,
 * 2026-12-09 20:15 UTC).
 */
const ninetieth = (values: number[]): number => {
  const sorted = [...values].toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(0.9 * sorted.length))] ?? 0
}

const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

export function mergeTimes(recorded: Record<string, number>, baseline: Record<string, number>): Record<string, number> {
  const live = Object.entries(recorded).filter(([, time]) => Number.isFinite(time))
  return { ...baseline, ...Object.fromEntries(live) }
}

/** Each pair's weight: its recorded time, or the 90th percentile of the known ones, or 1 each when none is known. */
function weigh(pairs: string[], times: Record<string, number>): { key: string; weight: number }[] {
  const timeOf = (key: string): number | undefined => {
    const time = times[key]
    return typeof time === 'number' && Number.isFinite(time) ? time : undefined
  }
  const known = pairs.map(timeOf).filter((time): time is number => time !== undefined)
  const fallback = known.length > 0 ? ninetieth(known) : 1
  return [...new Set(pairs)]
    .map((key) => ({ key, weight: timeOf(key) ?? fallback }))
    .toSorted((a, b) => b.weight - a.weight || byName(a.key, b.key))
}

/** Milliseconds a worker spends building the test game before its first test; the workers build one at a time. */
export const startCost = 8_000

/** The Playwright workers each piece runs; `ci.yml`'s `--workers` is held to it by `tests/ci-caches.test.ts`. */
export const defaultWorkers = 2

/**
 * Pairs in the order Playwright runs them: every pair of the config's first project, then the next, each project's
 * files in the order listed. A project the config does not name comes last.
 */
export function playwrightOrder(pairs: Pair[], projects: string[]): Pair[] {
  const rank = (project: string): number => {
    const at = projects.indexOf(project)
    return at < 0 ? projects.length : at
  }
  return pairs.toSorted((a, b) => rank(a.project) - rank(b.project))
}

interface ReplayPair {
  key: string
  weight: number
  rank: number
  alone: boolean
}

function replayOrder(order: string[]) {
  const places = new Map(order.map((key, index) => [key, index]))
  return (key: string, weight: number): ReplayPair => ({
    key,
    weight,
    rank: places.get(key) ?? order.length,
    alone: isAlone(key),
  })
}

const listed = (a: ReplayPair, b: ReplayPair): number => a.rank - b.rank || byName(a.key, b.key)

// Keep both sums in listed order, including fractional times for tests that run alone.
function replay(pairs: ReplayPair[], workers: number): number {
  const free = Array.from({ length: Math.max(1, workers) }, (_, index) => (index + 1) * startCost)
  let hasTogether = false
  let hasAlone = false
  let aloneTime = 0
  for (const pair of pairs) {
    if (pair.alone) {
      hasAlone = true
      aloneTime += pair.weight
      continue
    }
    hasTogether = true
    let first = 0
    for (let index = 1; index < free.length; index++) if ((free[index] ?? 0) < (free[first] ?? 0)) first = index
    free[first] = (free[first] ?? 0) + pair.weight
  }
  return (hasTogether ? Math.max(...free) : 0) + (hasAlone ? startCost + aloneTime : 0)
}

/**
 * How long a piece takes, replaying how Playwright runs it rather than adding up its times: its pairs in the listed
 * `order` (a pair the order leaves out comes after, by name), each to the worker that is free first, every worker
 * starting `startCost` after the one before it. Then the alone pairs, in their own Playwright call: one more start and
 * their times in a row. `times` is in milliseconds; a pair with none weighs nothing here (`pack` fills them in).
 */
export function estimate(keys: string[], order: string[], times: Record<string, number>, workers: number): number {
  const pair = replayOrder(order)
  return replay([...new Set(keys)].map((key) => pair(key, times[key] ?? 0)).toSorted(listed), workers)
}

/**
 * The first way to fill pieces, kept as the fallback: longest first, each into the piece with the least time in it,
 * ties by name and then by the lower piece. It balances the sums, not how long a piece really takes.
 */
export function packBySum(pairs: string[], times: Record<string, number>, count: number): string[][] {
  const pieces = Array.from({ length: count }, () => ({ keys: [] as string[], load: 0 }))
  for (const { key, weight } of weigh(pairs, times)) {
    let lightest = pieces[0]
    for (const piece of pieces) if (lightest === undefined || piece.load < lightest.load) lightest = piece
    if (lightest === undefined) break
    lightest.keys.push(key)
    lightest.load += weight
  }
  return pieces.map((piece) => piece.keys.toSorted())
}

/** Longest first, each into the piece whose replayed time after taking it is lowest; ties by the lower sum, then piece. */
function packByReplay(
  weighed: { key: string; weight: number }[],
  count: number,
  order: string[],
  workers: number,
): string[][] {
  const pair = replayOrder(order)
  const pieces = Array.from({ length: count }, () => ({ pairs: [] as ReplayPair[], load: 0 }))
  for (const { key, weight } of weighed) {
    const candidate = pair(key, weight)
    let best: { piece: (typeof pieces)[number]; after: number; at: number } | undefined
    for (const piece of pieces) {
      // weigh already removed duplicates. Try one insertion, then keep only the winning placement.
      let at = piece.pairs.length
      while (at > 0 && listed(piece.pairs[at - 1]!, candidate) > 0) at--
      piece.pairs.splice(at, 0, candidate)
      const after = replay(piece.pairs, workers)
      piece.pairs.splice(at, 1)
      if (best === undefined || after < best.after || (after === best.after && piece.load < best.piece.load))
        best = { piece, after, at }
    }
    if (best === undefined) break
    best.piece.pairs.splice(best.at, 0, candidate)
    best.piece.load += weight
  }
  return pieces.map((piece) => piece.pairs.map(({ key }) => key).toSorted())
}

/**
 * Splits pairs into `count` pieces that finish as close together as they can. Both fillings are worked out and the one
 * whose slowest piece is quicker by `estimate` is kept, the replay on a tie, so the replay can never make it worse.
 * A pair with no recorded time weighs the 90th percentile of the known ones; with no times at all every pair weighs
 * the same.
 * `order` is Playwright's listed order (sorted by name when not given). Every input is fixed by the commit, so every
 * machine gets the same answer.
 */
export function pack(
  pairs: string[],
  times: Record<string, number>,
  count: number,
  options: { order?: string[]; workers?: number } = {},
): string[][] {
  const weighed = weigh(pairs, times)
  const weights = Object.fromEntries(weighed.map(({ key, weight }) => [key, weight]))
  const order = options.order ?? weighed.map(({ key }) => key).toSorted()
  const workers = options.workers ?? defaultWorkers
  const slowest = (pieces: string[][]): number =>
    Math.max(0, ...pieces.map((piece) => estimate(piece, order, weights, workers)))
  const replayed = packByReplay(weighed, count, order, workers)
  const summed = packBySum(pairs, times, count)
  return slowest(replayed) <= slowest(summed) ? replayed : summed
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
  if (name === 'examples-3d' && /^(sectors|looks|modern|physics|troupe)\/(src\/|public\/|index\.html$)/.test(inner))
    return { kind: 'reach', name }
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
  // `input.pairs` comes in Playwright's own order (`reportPairs`), which is the order each piece runs its pairs in.
  const fill = { order: input.pairs.map(pairKey), workers: input.workers ?? defaultWorkers }
  const everything = (why: string[]): Manifest => ({
    mode: 'all',
    why,
    pairs: allKeys,
    pieces: pack(allKeys, input.times, input.pieces, fill),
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
  return { mode: 'some', why, pairs, pieces: pack(pairs, input.times, input.pieces, fill) }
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
export function gather(readers: Readers, pieces: number, workers = defaultWorkers): Input {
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
    workers,
  }
}

interface ReportSuite {
  specs?: { file: string; tests: { projectName: string }[] }[]
  suites?: ReportSuite[]
}

/** The pairs in a Playwright JSON report, in the order Playwright runs them when the report names its projects. */
export function reportPairs(report: { config?: { projects?: { name: string }[] }; suites?: ReportSuite[] }): Pair[] {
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
  const projects = (report.config?.projects ?? []).map((project) => project.name)
  return playwrightOrder([...found.values()], projects)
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
  const report = JSON.parse(out) as Parameters<typeof reportPairs>[0] & { errors?: unknown[] }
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
  const workers = Number(option(args, '--workers', String(defaultWorkers)))
  const reportsDir = option(args, '--reports', 'reports')
  const listsDir = option(args, '--lists', 'selected')
  if (!Number.isInteger(piece) || !Number.isInteger(count) || piece < 1 || piece > count)
    throw new Error(`--piece ${piece} is not one of 1 to ${count}`)
  if (!Number.isInteger(workers) || workers < 1)
    throw new Error(`--workers ${workers} is not a whole number of 1 or more`)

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
        const recorded = text === '' ? {} : JSON.parse(text)
        if (!recorded || typeof recorded !== 'object' || Array.isArray(recorded))
          throw new Error('expected a map of browser times')
        const baseline = JSON.parse(readFileSync(new URL('./browser-times-baseline.json', import.meta.url), 'utf8'))
        return mergeTimes(recorded, baseline)
      },
    },
    count,
    workers,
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
  // A list with nothing in it calls no Playwright, so its report is written here; `browser-all` finds both of each piece's.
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
