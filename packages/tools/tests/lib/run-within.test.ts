// The newcomer journey runs real commands (build, pack, npm install). One that stalls must fail on its own, quickly,
// and say which command it was, inside the CI piece's time; a silent stall cost a merge on 2026-12-02 (see
// docs/superpowers/flaky/2026-12-02-newcomer-journey-silent-stall.md).
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { commandLimit, journeyLimit, runWithin, runWithinInBackground } from './run-within.ts'

const repo = fileURLToPath(new URL('../../../../', import.meta.url))

describe('runWithin', () => {
  test('gives back what the command printed', () => {
    expect(runWithin(repo, 'node', ['-e', 'console.log("hello")'])).toBe('hello\n')
  })

  test('a command that stalls fails at its limit and names itself', () => {
    const started = Date.now()
    expect(() => runWithin(repo, 'node', ['-e', 'setTimeout(() => {}, 30000)'], {}, 500)).toThrow(
      /node -e setTimeout.*did not finish in 0\.5 s/s,
    )
    expect(Date.now() - started).toBeLessThan(5000)
  })

  test('a command that fails shows what it printed', () => {
    expect(() => runWithin(repo, 'node', ['-e', 'console.error("broken thing"); process.exit(3)'])).toThrow(
      /broken thing/,
    )
  })

  test('the background way stalls out the same', async () => {
    const started = Date.now()
    await expect(runWithinInBackground(repo, 'node', ['-e', 'setTimeout(() => {}, 30000)'], {}, 500)).rejects.toThrow(
      /did not finish in 0\.5 s/,
    )
    expect(Date.now() - started).toBeLessThan(5000)
  })

  test('npm gives up on a stalled download long before its own five minutes', () => {
    const timeout = runWithin(repo, 'npm', ['config', 'get', 'fetch-timeout']).trim()
    expect(Number(timeout)).toBeLessThanOrEqual(30_000)
  })
})

describe('the newcomer journey fits its CI piece', () => {
  test('both of its runs can time out inside the browser job, with time left to report', () => {
    const workflow = readFileSync(`${repo}.github/workflows/ci.yml`, 'utf8')
    const browserJob = workflow.slice(workflow.indexOf('\n  browser:'))
    const minutes = Number(/timeout-minutes: (\d+)/.exec(browserJob)?.[1])
    expect(minutes).toBeGreaterThan(0)
    // Setting up the piece and the other tests in it take about four minutes at most (3 on main dfa7538).
    expect(2 * journeyLimit + 4 * 60_000).toBeLessThanOrEqual(minutes * 60_000)
    // Each command has room inside the journey's own limit.
    expect(commandLimit).toBeLessThan(journeyLimit)
  })
})
