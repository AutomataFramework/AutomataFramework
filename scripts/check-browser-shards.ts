// Fails unless the browser test pieces together ran every browser test exactly once. CI splits `pnpm test:browser`
// into pieces that run side by side (`--shard`); each piece writes a Playwright JSON report, and one piece also writes
// the list of every test (`--list`). A test counts as run when it has a result, a skipped one included.
//
// When CI sizes the run (`scripts/select-browser-tests.ts`), each piece also writes the manifest it chose from, and
// the list is made from the manifest's pairs. Then this also fails when the pieces chose differently, when the list is
// not exactly the chosen pairs, when a chosen pair has no test with a result, or when a run that chose nothing ran
// something. Without manifests it checks as it always did.
//
// Given the reports folder and the number of pieces (`--reports <folder> --pieces <n>`), it first fails on a missing
// file, a file for a piece above n, or a manifest not split into n pieces, so a count that disagrees anywhere fails.
//
// Usage: node scripts/check-browser-shards.ts --reports <folder> --pieces <n>
//    or: node scripts/check-browser-shards.ts <list.json> <piece.json>... [--manifest <manifest.json>]...
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Manifest } from './select-browser-tests.ts'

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
function tests(report: Report): Map<string, { name: string; ran: boolean; pair: string }> {
  const found = new Map<string, { name: string; ran: boolean; pair: string }>()
  const walk = (suite: Suite): void => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const name = `${spec.title} [${test.projectName}] (${spec.file}:${spec.line})`
        found.set(name, { name, ran: test.results.length > 0, pair: `[${test.projectName}] › ${spec.file}` })
      }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const suite of report.suites) walk(suite)
  return found
}

/** What every piece must agree on. */
const shape = (manifest: Manifest) => JSON.stringify([manifest.mode, manifest.pairs, manifest.pieces])

/** Every way the manifests disagree with each other or with the list. */
function manifestGaps(listed: Map<string, { pair: string }>, manifests: Manifest[]): string[] {
  const [first] = manifests
  if (first === undefined) return []
  const gaps: string[] = []
  manifests.forEach((manifest, index) => {
    if (shape(manifest) !== shape(first))
      gaps.push(`the pieces chose different tests: piece ${index + 1} differs from piece 1`)
  })
  const chosen = new Set(first.pairs)
  const inList = new Set([...listed.values()].map((test) => test.pair))
  for (const pair of [...inList].toSorted())
    if (!chosen.has(pair)) gaps.push(`the list has ${pair}, which the manifest did not choose`)
  for (const pair of first.pairs)
    if (!inList.has(pair)) gaps.push(`the manifest chose ${pair}, which is not in the list`)
  return gaps
}

/**
 * Every way the pieces fall short of running each listed test once, and with manifests, each chosen pair. Empty when
 * they don't.
 */
export function findGaps(list: Report, pieces: Report[], manifests: Manifest[] = []): string[] {
  const listed = tests(list)
  const runs = new Map<string, { name: string; count: number }>()
  const pairsRun = new Set<string>()
  for (const piece of pieces)
    for (const [key, test] of tests(piece)) {
      if (!test.ran) continue
      const seen = runs.get(key)
      runs.set(key, { name: test.name, count: (seen?.count ?? 0) + 1 })
      pairsRun.add(test.pair)
    }
  if (manifests[0]?.mode === 'none') {
    const gaps = manifestGaps(listed, manifests)
    for (const run of runs.values()) gaps.push(`the manifest chose no tests, but ${run.name} ran`)
    return gaps
  }
  if (listed.size === 0) return ['the list has no tests', ...manifestGaps(listed, manifests)]
  const gaps: string[] = manifestGaps(listed, manifests)
  for (const pair of manifests[0]?.pairs ?? [])
    if (!pairsRun.has(pair)) gaps.push(`${pair} was chosen but no test in it has a result`)
  for (const [key, test] of listed) {
    const count = runs.get(key)?.count ?? 0
    if (count === 0) gaps.push(`${test.name} did not run`)
    else if (count > 1) gaps.push(`${test.name} ran in ${count} pieces`)
  }
  for (const [key, run] of runs) if (!listed.has(key)) gaps.push(`${run.name} ran but is not in the list`)
  return gaps
}

const read = <Shape>(file: string): Shape => JSON.parse(readFileSync(file, 'utf8')) as Shape

const isCount = (pieces: number): boolean => Number.isInteger(pieces) && pieces >= 1

/** The files `browser-all` reads from a reports folder for `pieces` pieces: each piece's report, then the alone ones. */
export function folderFiles(folder: string, pieces: number): { list: string; reports: string[]; manifests: string[] } {
  const each = (name: (piece: number) => string) =>
    Array.from({ length: pieces }, (_, index) => join(folder, name(index + 1)))
  return {
    list: join(folder, 'list.json'),
    reports: [...each((piece) => `piece-${piece}.json`), ...each((piece) => `piece-${piece}-alone.json`)],
    manifests: each((piece) => `manifest-${piece}.json`),
  }
}

/**
 * Checks a reports folder for exactly `pieces` pieces: every file there, none for a piece above it, every manifest
 * split into that many pieces, and then every test run once, as `findGaps` checks it. A count that disagrees anywhere
 * fails; it never checks fewer tests.
 */
export function checkFolder(folder: string, pieces: number): { gaps: string[]; summary: string } {
  if (!isCount(pieces)) return { gaps: [`--pieces ${pieces} is not a whole number of 1 or more`], summary: '' }
  const files = folderFiles(folder, pieces)
  const wanted = [files.list, ...files.reports, ...files.manifests]
  const gaps = wanted.filter((file) => !existsSync(file)).map((file) => `${basename(file)} is missing`)
  for (const name of readdirSync(folder).toSorted()) {
    const piece = /^(?:piece-(\d+)(?:-alone)?|manifest-(\d+))\.json$/.exec(name)
    if (piece !== null && Number(piece[1] ?? piece[2]) > pieces) gaps.push(`${name} is for a piece above ${pieces}`)
  }
  if (gaps.length > 0) return { gaps, summary: `${gaps.length} gaps: the reports folder is not ${pieces} pieces.` }

  const manifests = files.manifests.map((file) => read<Manifest>(file))
  manifests.forEach((manifest, index) => {
    if (manifest.pieces.length !== pieces)
      gaps.push(`manifest-${index + 1}.json split the tests into ${manifest.pieces.length} pieces, not ${pieces}`)
  })
  const list = read<Report>(files.list)
  gaps.push(
    ...findGaps(
      list,
      files.reports.map((file) => read<Report>(file)),
      manifests,
    ),
  )
  const mode = manifests[0] ? ` Mode ${manifests[0].mode}: ${manifests[0].why.join('; ')}` : ''
  const summary =
    gaps.length === 0
      ? `All ${tests(list).size} browser tests ran once across ${pieces} pieces (${files.reports.length} reports).`
      : `${gaps.length} gaps: the browser tests did not run as chosen.`
  return { gaps, summary: `${summary}${mode}` }
}

const usage = [
  'Usage: node scripts/check-browser-shards.ts --reports <folder> --pieces <n>',
  '   or: node scripts/check-browser-shards.ts <list.json> <piece.json>... [--manifest <manifest.json>]...',
].join('\n')

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.includes('--reports') || args.includes('--pieces')) {
    const folder = args[args.indexOf('--reports') + 1]
    const pieces = args[args.indexOf('--pieces') + 1]
    if (!args.includes('--reports') || !args.includes('--pieces') || folder === undefined || pieces === undefined) {
      console.error(usage)
      process.exit(1)
    }
    const { gaps, summary } = checkFolder(folder, Number(pieces))
    for (const gap of gaps) console.error(gap)
    if (summary !== '') console.log(summary)
    process.exit(gaps.length === 0 ? 0 : 1)
  }
  const files: string[] = []
  const manifestFiles: string[] = []
  for (let index = 0; index < args.length; index++) {
    const arg = args[index] ?? ''
    if (arg === '--manifest') manifestFiles.push(args[++index] ?? '')
    else files.push(arg)
  }
  const [listFile, ...pieceFiles] = files
  if (listFile === undefined || pieceFiles.length === 0 || manifestFiles.includes('')) {
    console.error(usage)
    process.exit(1)
  }
  const list = read<Report>(listFile)
  const manifests = manifestFiles.map((file) => read<Manifest>(file))
  const gaps = findGaps(
    list,
    pieceFiles.map((file) => read<Report>(file)),
    manifests,
  )
  for (const gap of gaps) console.error(gap)
  const mode = manifests[0] ? ` Mode ${manifests[0].mode}: ${manifests[0].why.join('; ')}` : ''
  console.log(
    gaps.length === 0
      ? `All ${tests(list).size} browser tests ran once across ${pieceFiles.length} pieces.${mode}`
      : `${gaps.length} gaps: the browser tests did not run as chosen.${mode}`,
  )
  process.exit(gaps.length === 0 ? 0 : 1)
}
