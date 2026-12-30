// Runs the unit tests: all of them, the files and options given, or with `--package`, those of the packages named.
//
// Usage: bun scripts/test.ts [<path or Bun option>...]
//    or: bun scripts/test.ts --package <package>... [<Bun option>...]
// Give an option its value with `=`; after `--package`, a word on its own is read as a package.
import { existsSync, globSync, mkdtempDisposableSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { copyScreens } from '../packages/create-automata/src/lib/shared.ts'

const root = join(import.meta.dirname, '..')

/** The arguments for `bun test` once `--package` names are turned into their test folders. */
export function testArguments(args: string[], hasTests: (folder: string) => boolean): string[] {
  const [mode, ...rest] = args
  if (mode !== '--package') return args
  const names = [...new Set(rest.filter((arg) => !arg.startsWith('-')))]
  if (names.length === 0) throw new Error('Name a package, as in `pnpm test:pkg core`.')
  const folders = names.map((name) => `./packages/${name}/tests`)
  const missing = names.filter((_, index) => !hasTests(folders[index] ?? ''))
  if (missing.length > 0) throw new Error(`No unit tests under packages/ for ${missing.join(', ')}.`)
  return [...folders, ...rest.filter((arg) => arg.startsWith('-'))]
}

/** Keep Windows at two workers to limit build lock contention. */
export function testParallelism(windows: boolean, cores: number): number {
  const count = Number.isFinite(cores) ? Math.trunc(cores) : 2
  return windows ? 2 : Math.min(4, Math.max(2, count))
}

type Environment = Record<string, string | undefined>

/** Limit Rayon workers per build when multiple test suites build games at once. */
export function testEnvironment(windows: boolean, environment: Environment): Environment {
  const defaults = windows || environment.CI ? { RAYON_NUM_THREADS: windows ? '4' : '2' } : {}
  return { ...defaults, ...environment, AUTOMATA_BUILT: '1' }
}

/** These suites build the same games and contend for the same build locks, so Windows gives each a turn of its own. */
const buildSuites = ['tests/scripts/preview.test.ts', 'tests/scripts/figure.test.ts']

// Measured milliseconds, longest first. Keep equal durations in their original order.
const durations = new Map([
  ['packages/characters/tests/template.test.ts', 307_500],
  ['packages/characters/tests/clearance.test.ts', 140_800],
  ['tests/scripts/figure.test.ts', 130_400],
  ['tests/scripts/preview.test.ts', 124_400],
  ['tests/consumers/packed.test.ts', 113_400],
  ['packages/characters/tests/outfit.test.ts', 98_700],
  ['packages/cloth/tests/clearance.test.ts', 97_700],
  ['packages/tools/tests/features/commands/packs.test.ts', 90_300],
  ['packages/characters/tests/author.test.ts', 73_500],
  ['packages/core/tests/features/rollback/session.test.ts', 64_600],
  ['packages/world-builder/tests/asset.test.ts', 52_700],
  ['packages/cloth/tests/figure.test.ts', 51_600],
  ['packages/characters/tests/troupe.test.ts', 49_200],
  ['packages/characters/tests/partial-outfit.test.ts', 46_300],
  ['tests/scripts/check-base-figure-3d.test.ts', 42_100],
  ['packages/characters/tests/standalone.test.ts', 37_100],
  ['tests/scripts/prepare-base-figure-3d.test.ts', 33_400],
  ['tests/scripts/environment-examples.test.ts', 31_900],
  ['packages/characters/tests/hair.test.ts', 27_500],
  ['packages/world-builder/tests/bake-profile.test.ts', 25_600],
  ['tests/every-example-opens.test.ts', 22_600],
  ['packages/characters/tests/cloth.test.ts', 21_400],
  ['packages/3d/tests/features/baked-light/atlas.test.ts', 20_300],
  ['packages/world-builder/tests/light.test.ts', 19_400],
  ['tests/looks/look.test.ts', 17_800],
  ['tests/scripts/publish-preview.test.ts', 15_800],
  ['packages/tools/tests/features/check/starter-skills.test.ts', 15_000],
  ['tests/cheatsheet.test.ts', 13_900],
  ['tests/no-content.test.ts', 13_800],
  ['packages/characters/tests/palette.test.ts', 13_600],
  ['tests/content-edits.test.ts', 13_600],
  ['packages/characters/tests/shape.test.ts', 13_400],
  ['tests/character-kinds.test.ts', 13_200],
  ['tests/content-parity.test.ts', 13_100],
  ['packages/shell/tests/features/words/words.test.ts', 13_000],
  ['packages/characters/tests/author-game.test.ts', 12_500],
  ['packages/tools/tests/features/commands/scaffold.test.ts', 12_300],
  ['packages/shell/tests/features/words/plugin.test.ts', 12_100],
  ['packages/3d/tests/features/rig/locomotion.test.ts', 11_300],
  ['packages/characters/tests/flexion.test.ts', 10_100],
])

export const suiteDurations: ReadonlyMap<string, number> = durations
export const slowSuites: readonly string[] = [...durations.keys()]

function priority(file: string): number {
  const index = slowSuites.indexOf(file.replace(/^\.\//, ''))
  return index < 0 ? 0 : slowSuites.length - index
}

const fileOrPatternOptions = new Set([
  '-t',
  '--test-name-pattern',
  '--path-ignore-patterns',
  '--preload',
  '--reporter-outfile',
  '--timings',
])

function isPath(arg: string, index: number, args: readonly string[]): boolean {
  return !arg.startsWith('-') && !fileOrPatternOptions.has(args[index - 1] ?? '')
}

function isTestFile(arg: string, index: number, args: readonly string[]): boolean {
  return arg.endsWith('.test.ts') && isPath(arg, index, args)
}

export function shouldSchedule(paths: readonly string[], windows: boolean): boolean {
  if (windows || paths.some((arg) => arg.startsWith('--timings'))) return false
  return paths.some((arg, index) => isPath(arg, index, paths) && (!arg.endsWith('.test.ts') || priority(arg) > 0))
}

/** Sort only file slots so an option stays beside its value. */
export function orderTestFiles(files: readonly string[]): string[] {
  const ordered = files.filter(isTestFile).toSorted((left, right) => priority(right) - priority(left))
  let index = 0
  return files.map((arg, position) => (isTestFile(arg, position, files) ? ordered[index++]! : arg))
}

function ignoredPaths(): string[] {
  const configuration = Bun.TOML.parse(readFileSync(join(root, 'bunfig.toml'), 'utf8')) as {
    test: { pathIgnorePatterns: string[] }
  }
  return configuration.test.pathIgnorePatterns
}

export function discoverTestFiles(): string[] {
  return globSync('**/*.test.ts', { cwd: root, exclude: [...ignoredPaths(), '**/node_modules/**'] }).map(
    (path) => './' + path.replaceAll(sep, '/'),
  )
}

// Bun reorders parallel runs and gives unknown files priority. Give every file a weight, including ordinary tests.
export function testTimings(paths: readonly string[]) {
  const files = Object.fromEntries(
    paths.map((path) => {
      const file = path.replace(/^\.\//, '')
      return [file, durations.get(file) ?? 200]
    }),
  )
  return { version: 1, files }
}

/** Compiling messages and launching child processes can exceed Bun's 5s default on busy workers. */
export function testTimeout(windows: boolean): string {
  return windows ? '--timeout=30000' : '--timeout=15000'
}

/** The `bun test` runs for the arguments given, in order. Options go to every run. */
export function testTurns(args: string[], windows: boolean): string[][] {
  const suites = buildSuites.map((path) => `./${path}`)
  if (!windows || !suites.every((path) => args.includes(path))) return [args]
  const options = args.filter((arg) => !arg.startsWith('./'))
  const remaining = args.filter((arg) => arg.startsWith('./') && !suites.includes(arg))
  // With no path left, a last run would test everything.
  const turns = suites.map((path) => [path])
  if (remaining.length > 0) turns.push(remaining)
  return turns.map((paths) => paths.concat(options))
}

export function needsStarter(args: readonly string[]): boolean {
  return !args.some(isPath) || args.some((path) => path.replaceAll('\\', '/').includes('packages/core/tests'))
}

// The rollback fixture imports the 2D starter in place to resolve workspace packages.
function prepareStarter() {
  const starter = join(root, 'packages/create-automata/template')
  const screens = join(starter, 'public/screens')
  const added = readdirSync(join(root, 'packages/create-automata/shared/screens'))
    .map((name) => join(screens, name))
    .filter((path) => !existsSync(path))
  copyScreens(starter)
  return () => {
    for (const file of added) rmSync(file, { force: true })
  }
}

if (import.meta.main) {
  const windows = process.platform === 'win32'
  const parallel = '--parallel=' + testParallelism(windows, availableParallelism())

  // The root holds `bunfig.toml`, so a package's own `test` script runs from there too.
  const run = async (args: string[]) => {
    const paths = windows ? args : orderTestFiles(args.length ? args : discoverTestFiles())
    const options = ['--isolate', parallel, testTimeout(windows)]
    const schedule = shouldSchedule(paths, windows)
    using directory = schedule ? mkdtempDisposableSync(join(tmpdir(), 'unit-tests-')) : undefined
    if (directory) {
      const timings = join(directory.path, 'timings.json')
      // The selector can mix package folders with individual files.
      const files = args.length ? discoverTestFiles() : paths
      writeFileSync(timings, JSON.stringify(testTimings(files)))
      options.push('--timings=' + timings)
    }
    const cleanup = needsStarter(args) ? prepareStarter() : undefined
    try {
      const tests = Bun.spawn([process.execPath, 'test', ...options, ...paths], {
        cwd: root,
        env: testEnvironment(windows, process.env),
        stdin: 'inherit',
        stdout: 'inherit',
        stderr: 'inherit',
      })
      return await tests.exited
    } finally {
      cleanup?.()
    }
  }

  let args: string[]
  try {
    args = testArguments(process.argv.slice(2), (folder) => existsSync(join(root, folder)))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
  // Every turn runs, even when an earlier one failed. The first failure is the result.
  const runTurns = async (turns: string[][]) => {
    let result = 0
    for (const turn of turns) {
      // oxlint-disable-next-line no-await-in-loop -- the turns must not overlap.
      const status = await run(turn)
      result ||= status
    }
    return result
  }
  if (!windows || args.length) process.exit(await runTurns(testTurns(args, windows)))

  // Command-line patterns replace Bun's configuration, so retain the browser and dependency exclusions.
  const alreadyRun = [...ignoredPaths(), ...buildSuites]
  const remaining = alreadyRun.map((path) => '--path-ignore-patterns=' + path)
  process.exit(await runTurns([...buildSuites.map((path) => ['./' + path]), remaining]))
}
