// Records how long each browser test pair took, from the six piece reports of a run on `main`. CI saves the file in
// its cache, and the next runs' pieces are filled evenly from it (`scripts/select-browser-tests.ts`). Only `main`
// writes it; nothing is committed. A pair is one spec file on one Playwright project, named as `--test-list` names it.
//
// Usage: node scripts/browser-times.ts <out.json> <piece.json>...
import { readFileSync, writeFileSync } from 'node:fs'

interface Suite {
  specs?: { file: string; tests: { projectName: string; results: { duration?: number }[] }[] }[]
  suites?: Suite[]
}
interface Report {
  suites?: Suite[]
}

/** GitHub caps a job's outputs at 1 MB, and the times travel as one; a file past this is a fault, not a cache. */
const limit = 500 * 1024

/** Milliseconds each pair took, summed over its tests and over every piece. */
export function recordTimes(reports: Report[]): Record<string, number> {
  const times: Record<string, number> = {}
  const walk = (suite: Suite): void => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const key = `[${test.projectName}] › ${spec.file}`
        const took = test.results.reduce((sum, result) => sum + (result.duration ?? 0), 0)
        times[key] = Math.round((times[key] ?? 0) + took)
      }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const report of reports) for (const suite of report.suites ?? []) walk(suite)
  return times
}

/** The file's text, sorted by pair so two runs of the same tests differ only in their numbers. */
export function timesJson(times: Record<string, number>): string {
  const sorted = Object.fromEntries(Object.entries(times).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  const text = `${JSON.stringify(sorted, null, 2)}\n`
  if (Buffer.byteLength(text) > limit)
    throw new Error(`the times file is ${Buffer.byteLength(text)} bytes, past 500 KB`)
  return text
}

if (import.meta.main) {
  const [out, ...pieceFiles] = process.argv.slice(2)
  if (out === undefined || pieceFiles.length === 0) {
    console.error('Usage: node scripts/browser-times.ts <out.json> <piece.json>...')
    process.exit(1)
  }
  const times = recordTimes(pieceFiles.map((file) => JSON.parse(readFileSync(file, 'utf8')) as Report))
  writeFileSync(out, timesJson(times))
  console.log(`Recorded the times of ${Object.keys(times).length} browser test pairs in ${out}.`)
}
