// Runs the unit tests: all of them, the files and options given, or with `--package`, those of the packages named.
//
// Usage: bun scripts/test.ts [<path or Bun option>...]
//    or: bun scripts/test.ts --package <package>... [<Bun option>...]
// Give an option its value with `=`; after `--package`, a word on its own is read as a package.
import { existsSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'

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

/** These suites build the same games and contend for the same build locks, so Windows gives each a turn of its own. */
const buildSuites = ['tests/scripts/preview.test.ts', 'tests/scripts/figure.test.ts']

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

if (import.meta.main) {
  const windows = process.platform === 'win32'
  const parallel = '--parallel=' + testParallelism(windows, availableParallelism())
  // Compiling messages and launching child processes can exceed Bun's 5s default on Windows.
  // Tests with their own deadlines keep them.
  const timeout = windows ? ['--timeout=30000'] : []

  // The root holds `bunfig.toml`, so a package's own `test` script runs from there too.
  const run = async (args: string[]) => {
    const tests = Bun.spawn([process.execPath, 'test', '--isolate', parallel, ...timeout, ...args], {
      cwd: root,
      env: { ...(windows ? { RAYON_NUM_THREADS: '4' } : {}), ...process.env, AUTOMATA_BUILT: '1' },
      stdin: 'inherit',
      stdout: 'inherit',
      stderr: 'inherit',
    })
    return tests.exited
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
  const configuration = Bun.TOML.parse(await Bun.file(join(root, 'bunfig.toml')).text()) as {
    test: { pathIgnorePatterns: string[] }
  }
  const alreadyRun = [...configuration.test.pathIgnorePatterns, ...buildSuites]
  const remaining = alreadyRun.map((path) => '--path-ignore-patterns=' + path)
  process.exit(await runTurns([...buildSuites.map((path) => ['./' + path]), remaining]))
}
