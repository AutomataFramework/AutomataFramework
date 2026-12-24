// Records how long each browser test pair took, from every piece report of a run on `main`. CI saves the file in
// its cache, and the next runs' pieces are filled evenly from it (`scripts/select-browser-tests.ts`). Only `main`
// writes it; nothing is committed. A pair is one spec file on one Playwright project, named as `--test-list` names it.
//
// A sized run measures only the pairs it chose. `--base-env <name>` names an environment variable with the times recorded
// so far, and the pairs this run skipped keep theirs.
//
// Usage: node scripts/browser-times.ts <out.json> --reports <folder> --pieces <n> [--base-env <name>]
//    or: node scripts/browser-times.ts <out.json> <piece.json>... [--base-env <name>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { folderFiles } from './check-browser-shards.ts'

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

/** `recorded` over `baseline`: each finite recorded time wins, and a pair with none keeps its earlier one. */
export function mergeTimes(recorded: Record<string, number>, baseline: Record<string, number>): Record<string, number> {
  const live = Object.entries(recorded).filter(([, time]) => Number.isFinite(time))
  return { ...baseline, ...Object.fromEntries(live) }
}

/**
 * The times recorded before this run, from the text CI passes along. Nothing recorded yet, or text that cannot be read,
 * gives none: the selector ran every test in that case, so this run's own times repair the record.
 */
export function earlierTimes(text: string | undefined): Record<string, number> {
  if (!text?.trim()) return {}
  try {
    const times: unknown = JSON.parse(text)
    if (times && typeof times === 'object' && !Array.isArray(times))
      return mergeTimes(times as Record<string, number>, {})
  } catch {}
  console.warn('The earlier times are not a map of browser times, so only this run is recorded.')
  return {}
}

/** The file's text, sorted by pair so two runs of the same tests differ only in their numbers. */
export function timesJson(times: Record<string, number>): string {
  const sorted = Object.fromEntries(Object.entries(times).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  const text = `${JSON.stringify(sorted, null, 2)}\n`
  if (Buffer.byteLength(text) > limit)
    throw new Error(`the times file is ${Buffer.byteLength(text)} bytes, past 500 KB`)
  return text
}

const readReport = (file: string): Report => JSON.parse(readFileSync(file, 'utf8')) as Report

/** The times from a reports folder of `pieces` pieces: each piece's report and its alone report, none missing. */
export function timesFromFolder(folder: string, pieces: number): Record<string, number> {
  if (!Number.isInteger(pieces) || pieces < 1) throw new Error(`--pieces ${pieces} is not a whole number of 1 or more`)
  const { reports } = folderFiles(folder, pieces)
  const missing = reports.filter((file) => !existsSync(file)).map((file) => `${basename(file)} is missing`)
  if (missing.length > 0) throw new Error(missing.join('; '))
  return recordTimes(reports.map(readReport))
}

if (import.meta.main) {
  const [out, ...rest] = process.argv.slice(2)
  const baseAt = rest.indexOf('--base-env')
  const [, baseName] = baseAt < 0 ? [] : rest.splice(baseAt, 2)
  const byFolder = rest.includes('--reports') || rest.includes('--pieces')
  const folder = rest[rest.indexOf('--reports') + 1]
  const pieces = rest[rest.indexOf('--pieces') + 1]
  const badFolder = byFolder && (!rest.includes('--reports') || !rest.includes('--pieces') || !folder || !pieces)
  if (out === undefined || rest.length === 0 || badFolder || (baseAt >= 0 && !baseName)) {
    console.error('Usage: node scripts/browser-times.ts <out.json> --reports <folder> --pieces <n> [--base-env <name>]')
    console.error('   or: node scripts/browser-times.ts <out.json> <piece.json>... [--base-env <name>]')
    process.exit(1)
  }
  const measured = byFolder ? timesFromFolder(folder ?? '', Number(pieces)) : recordTimes(rest.map(readReport))
  const times = mergeTimes(measured, baseName === undefined ? {} : earlierTimes(process.env[baseName]))
  writeFileSync(out, timesJson(times))
  console.log(
    `Recorded the times of ${Object.keys(measured).length} browser test pairs in ${out}, which now holds ${Object.keys(times).length}.`,
  )
}
