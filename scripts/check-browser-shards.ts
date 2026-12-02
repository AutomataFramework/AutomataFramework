// Fails unless the browser test pieces together ran every browser test exactly once. CI splits `pnpm test:browser`
// into pieces that run side by side (`--shard`); each piece writes a Playwright JSON report, and one piece also writes
// the list of every test (`--list`). A test counts as run when it has a result, a skipped one included.
//
// Usage: node scripts/check-browser-shards.ts <list.json> <piece.json>...
import { readFileSync } from 'node:fs'

interface Test {
  projectName: string
  results: unknown[]
}
interface Spec {
  /** Playwright's own id, which this check ignores (see `tests`). */
  id?: string
  title: string
  file: string
  line: number
  tests: Test[]
}
interface Suite {
  specs?: Spec[]
  suites?: Suite[]
}
/** The part of a Playwright JSON report this check reads. */
export interface Report {
  suites: Suite[]
}

/**
 * Each test in a report, keyed by its title, project, file and line, with whether it ran. Playwright's spec id is not
 * the key: it differs between a sharded run and the list.
 */
function tests(report: Report): Map<string, { name: string; ran: boolean }> {
  const found = new Map<string, { name: string; ran: boolean }>()
  const walk = (suite: Suite): void => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const name = `${spec.title} [${test.projectName}] (${spec.file}:${spec.line})`
        found.set(name, { name, ran: test.results.length > 0 })
      }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const suite of report.suites) walk(suite)
  return found
}

/** Every way the pieces fall short of running each listed test once. Empty when they don't. */
export function findGaps(list: Report, pieces: Report[]): string[] {
  const listed = tests(list)
  if (listed.size === 0) return ['the list has no tests']
  const runs = new Map<string, { name: string; count: number }>()
  for (const piece of pieces)
    for (const [key, test] of tests(piece)) {
      if (!test.ran) continue
      const seen = runs.get(key)
      runs.set(key, { name: test.name, count: (seen?.count ?? 0) + 1 })
    }
  const gaps: string[] = []
  for (const [key, test] of listed) {
    const count = runs.get(key)?.count ?? 0
    if (count === 0) gaps.push(`${test.name} did not run`)
    else if (count > 1) gaps.push(`${test.name} ran in ${count} pieces`)
  }
  for (const [key, run] of runs) if (!listed.has(key)) gaps.push(`${run.name} ran but is not in the list`)
  return gaps
}

if (import.meta.main) {
  const [listFile, ...pieceFiles] = process.argv.slice(2)
  if (listFile === undefined || pieceFiles.length === 0) {
    console.error('Usage: node scripts/check-browser-shards.ts <list.json> <piece.json>...')
    process.exit(1)
  }
  const read = (file: string): Report => JSON.parse(readFileSync(file, 'utf8')) as Report
  const list = read(listFile)
  const gaps = findGaps(list, pieceFiles.map(read))
  for (const gap of gaps) console.error(gap)
  console.log(
    gaps.length === 0
      ? `All ${tests(list).size} browser tests ran once across ${pieceFiles.length} pieces.`
      : `${gaps.length} browser tests did not run exactly once.`,
  )
  process.exit(gaps.length === 0 ? 0 : 1)
}
