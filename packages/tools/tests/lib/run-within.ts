// Runs a real command for a journey, with a limit, so one that stalls fails by itself and says which it was.
//
// The newcomer journey builds, packs and installs real packages, and npm reaches the registry. Unbounded, a stalled
// download waits npm's own five minutes before it tries again, and a blocking call holds Playwright's event loop, so
// not even the test's own limit can fire: the CI piece runs out of time and is cancelled with nothing said.
import { type ExecFileException, execFile, execFileSync } from 'node:child_process'

/**
 * The newcomer journey's own limit. Both of its runs (tablet, computer) fit in one CI browser piece: its
 * `timeout-minutes` in `ci.yml`, which `run-within.test.ts` reads.
 */
export const journeyLimit = 180_000
/** One command's limit. The whole journey, every command in it, took 33.4 s on the tablet in CI (main dfa7538). */
export const commandLimit = 90_000

// A stalled download is dropped after 30 seconds and npm tries again on a fresh connection (it tries twice more).
const npmSettings = { npm_config_fetch_timeout: '30000', npm_config_fetch_retry_maxtimeout: '10000' }

const tail = (text: unknown): string =>
  String(text ?? '')
    .trim()
    .split('\n')
    .slice(-20)
    .join('\n')

function explain(
  command: string,
  args: string[],
  cwd: string,
  limit: number,
  error: Partial<ExecFileException> & { stdout?: unknown; stderr?: unknown },
): Error {
  const named = `${command} ${args.join(' ')} (in ${cwd})`
  const what = error.code === 'ETIMEDOUT' || error.killed ? `did not finish in ${limit / 1000} s` : 'failed'
  return new Error(
    `${named} ${what}.\n--- what it printed ---\n${tail(error.stdout)}\n--- its errors ---\n${tail(error.stderr)}`,
  )
}

/** Runs a command and gives back what it printed; it fails if the command fails or runs past `limit`. */
export function runWithin(
  cwd: string,
  command: string,
  args: string[],
  env: Record<string, string> = {},
  limit = commandLimit,
): string {
  try {
    return execFileSync(command, args, {
      cwd,
      env: { ...process.env, ...npmSettings, ...env },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: limit,
      killSignal: 'SIGKILL',
    })
  } catch (error) {
    throw explain(command, args, cwd, limit, error as ExecFileException)
  }
}

/** The same, without blocking, for a command that talks to a server in this same process. */
export function runWithinInBackground(
  cwd: string,
  command: string,
  args: string[],
  env: Record<string, string> = {},
  limit = commandLimit,
): Promise<string> {
  return new Promise((done, fail) => {
    execFile(
      command,
      args,
      { cwd, env: { ...process.env, ...npmSettings, ...env }, timeout: limit, killSignal: 'SIGKILL' },
      (error, stdout, stderr) =>
        error ? fail(explain(command, args, cwd, limit, { ...error, stdout, stderr })) : done(stdout),
    )
  })
}
