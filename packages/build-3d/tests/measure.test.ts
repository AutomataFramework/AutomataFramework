import { expect, test } from 'bun:test'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { measureCommand, summary } from '../src/features/measure/measure.ts'

test('automata measure records a fixed tier and checks all six frame gates', async () => {
  const frames = Array.from({ length: 1000 }, (): [number, number, number] => [10, 1, 4])
  const report = { frames, memory: 900, reloaded: false }
  expect(summary(report, 1, true)).toMatchObject({ passed: true, p95: 10, p99: 10, drift: 0, meanResolutionScale: 1 })
  const threshold = frames.map((): [number, number, number] => [16.7, 0.85, 4])
  expect(summary({ ...report, frames: threshold }, 1, true).passed).toBe(true)
  expect(summary({ ...report, reloaded: true }, 1, true).passed).toBe(false)
  for (const [count, time, scale] of [
    [60, 17, 1],
    [15, 21, 1],
    [1, 34, 1],
    [1000, 10, 0.84],
    [100, 11.1, 1],
  ] as const) {
    const changed = structuredClone(report)
    for (let i = 1000 - count; i < 1000; i++) changed.frames[i] = [time, scale, 4]
    expect(summary(changed, 1, true).passed).toBe(false)
  }
  const cwd = mkdtempSync(join(tmpdir(), 'frames-'))
  const options = measureCommand.input.parse({ local: true, route: '/modern/', heat: true, duration: 1 })
  let closed = false
  try {
    mkdirSync(join(cwd, 'dist/modern'), { recursive: true })
    writeFileSync(join(cwd, 'dist/modern/index.html'), '<main></main>')
    const result = await measureCommand.run(options, {
      cwd,
      say: () => {},
      async browser() {
        return {
          async goto(url) {
            const html = await (await fetch(url + '?mode=test')).text()
            const endpoint = /url='([^']+)'/.exec(html)![1]!
            const response = await fetch(new URL(endpoint, url), { method: 'POST', body: JSON.stringify(report) })
            expect(response.status).toBe(204)
          },
          async evaluate() {
            throw Error()
          },
          async close() {
            closed = true
          },
        }
      },
    })
    expect(result.ok).toBe(true)
    expect(closed).toBe(true)
    const file = 'measurements/local-low-unversioned.json'
    expect(JSON.parse(readFileSync(join(cwd, file), 'utf8'))).toMatchObject({
      ...report,
      passed: true,
      tier: 'low',
      heat: true,
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('RST-90 automata measure without a local browser gives the installation sentence', async () => {
  const options = measureCommand.input.parse({ local: true })
  const result = await measureCommand.run(options, { cwd: '.', say: () => {} })
  expect(!result.ok && result.problems.map((problem) => problem.message)).toEqual([
    'Run npx playwright-core install chromium in the game folder to install a browser.',
  ])
})
