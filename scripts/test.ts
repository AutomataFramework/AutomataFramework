// Runs the unit tests: all of them, the files and options given, or with `--package`, those of the packages named.
//
// Usage: bun scripts/test.ts [<path or Bun option>...]
//    or: bun scripts/test.ts --package <package>... [<Bun option>...]
// Give an option its value with `=`; after `--package`, a word on its own is read as a package.
import { existsSync } from 'node:fs'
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

if (import.meta.main) {
  const windows = process.platform === 'win32'
  // Compiling messages and launching child processes can exceed Bun's 5s default on Windows.
  // Tests with their own deadlines keep them.
  const timeout = windows ? ['--timeout=30000'] : []

  // The root holds `bunfig.toml`, so a package's own `test` script runs from there too.
  const run = async (args: string[]) => {
    const tests = Bun.spawn([process.execPath, 'test', '--isolate', '--parallel=2', ...timeout, ...args], {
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
  if (!windows || args.length) process.exit(await run(args))

  // These suites build the same games and contend for the same build locks. On Windows,
  // give each a turn before the other files, even when an earlier suite failed.
  const preview = 'tests/scripts/preview.test.ts'
  const figure = 'tests/scripts/figure.test.ts'
  const previewResult = await run(['./' + preview])
  const figureResult = await run(['./' + figure])
  // Command-line patterns replace Bun's configuration, so retain the browser and dependency exclusions.
  const configuration = Bun.TOML.parse(await Bun.file(join(root, 'bunfig.toml')).text()) as {
    test: { pathIgnorePatterns: string[] }
  }
  const alreadyRun = [...configuration.test.pathIgnorePatterns, preview, figure]
  const remainingResult = await run(alreadyRun.map((path) => '--path-ignore-patterns=' + path))
  process.exit(previewResult || figureResult || remainingResult)
}
