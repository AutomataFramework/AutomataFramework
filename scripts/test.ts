const windows = process.platform === 'win32'
// Compiling messages and launching child processes can exceed Bun's 5s default on Windows.
// Tests with their own deadlines keep them.
const timeout = windows ? ['--timeout=30000'] : []

async function run(args: string[]) {
  const tests = Bun.spawn([process.execPath, 'test', '--isolate', '--parallel=2', ...timeout, ...args], {
    env: { ...(windows ? { RAYON_NUM_THREADS: '4' } : {}), ...process.env, AUTOMATA_BUILT: '1' },
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  })
  return tests.exited
}

const args = process.argv.slice(2)
if (!windows || args.length) process.exit(await run(args))

// These suites build the same games and contend for the same build locks. On Windows,
// give each a turn before the other files, even when an earlier suite failed.
const preview = 'tests/scripts/preview.test.ts'
const figure = 'tests/scripts/figure.test.ts'
const previewResult = await run(['./' + preview])
const figureResult = await run(['./' + figure])
// Command-line patterns replace Bun's configuration, so retain the browser and dependency exclusions.
const config = Bun.TOML.parse(await Bun.file('bunfig.toml').text()) as { test: { pathIgnorePatterns: string[] } }
const alreadyRun = [...config.test.pathIgnorePatterns, preview, figure]
const remainingResult = await run(alreadyRun.map((path) => '--path-ignore-patterns=' + path))
process.exit(previewResult || figureResult || remainingResult)
