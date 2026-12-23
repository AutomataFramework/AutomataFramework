import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkFolder, findGaps, folderFiles, type Report } from '../../scripts/check-browser-shards.ts'
import type { Manifest } from '../../scripts/select-browser-tests.ts'

// A report shaped like Playwright's JSON reporter: suites hold specs and more suites; each spec holds one test per
// project, and a test that ran has at least one result.
function report(tests: { id: string; project: string; ran: boolean }[]): Report {
  return {
    suites: [
      {
        specs: [],
        suites: [
          {
            specs: tests.map((t) => ({
              id: t.id,
              title: `test ${t.id}`,
              file: 'shell/tests/journeys/shell.spec.ts',
              line: 1,
              tests: [{ projectName: t.project, results: t.ran ? [{ status: 'passed' }] : [] }],
            })),
          },
        ],
      },
    ],
  }
}

const list = report([
  { id: 'a', project: 'small-phone', ran: false },
  { id: 'a', project: 'tablet', ran: false },
  { id: 'b', project: 'small-phone', ran: false },
])

describe('the browser pieces together ran every test', () => {
  test('every listed test ran once, across the pieces: no gaps', () => {
    const one = report([{ id: 'a', project: 'small-phone', ran: true }])
    const two = report([
      { id: 'a', project: 'tablet', ran: true },
      { id: 'b', project: 'small-phone', ran: true },
    ])
    expect(findGaps(list, [one, two])).toEqual([])
  })

  test('a test is matched by its file, place, title and project, not its id, which changes between runs', () => {
    const one = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: true },
      { id: 'b', project: 'small-phone', ran: true },
    ])
    for (const spec of one.suites[0]?.suites?.[0]?.specs ?? []) spec.id = `another-${spec.id}`
    expect(findGaps(list, [one])).toEqual([])
  })

  test('a test no piece was given is a gap', () => {
    const one = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: true },
    ])
    expect(findGaps(list, [one])).toEqual(['test b [small-phone] (shell/tests/journeys/shell.spec.ts:1) did not run'])
  })

  test('a test a piece was given but never ran is a gap', () => {
    const one = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: true },
      { id: 'b', project: 'small-phone', ran: false },
    ])
    expect(findGaps(list, [one])).toEqual(['test b [small-phone] (shell/tests/journeys/shell.spec.ts:1) did not run'])
  })

  test('a test that ran in two pieces is a gap', () => {
    const all = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: true },
      { id: 'b', project: 'small-phone', ran: true },
    ])
    const again = report([{ id: 'b', project: 'small-phone', ran: true }])
    expect(findGaps(list, [all, again])).toEqual([
      'test b [small-phone] (shell/tests/journeys/shell.spec.ts:1) ran in 2 pieces',
    ])
  })

  test('a test that ran but is not in the list is a gap', () => {
    const all = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: true },
      { id: 'b', project: 'small-phone', ran: true },
      { id: 'c', project: 'computer', ran: true },
    ])
    expect(findGaps(list, [all])).toEqual([
      'test c [computer] (shell/tests/journeys/shell.spec.ts:1) ran but is not in the list',
    ])
  })

  test('an empty list is a gap, so a broken list never passes', () => {
    expect(findGaps(report([]), [])).toEqual(['the list has no tests'])
  })
})

// A manifest from `scripts/select-browser-tests.ts`, as each piece writes it.
function manifest(mode: Manifest['mode'], pairs: string[]): Manifest {
  return { mode, why: ['test'], pairs, pieces: [pairs, [], [], [], [], []] }
}
const six = (one: Manifest) => [one, one, one, one, one, one]
const empty: Report = { suites: [] }
const both = ['[small-phone] › shell/tests/journeys/shell.spec.ts', '[tablet] › shell/tests/journeys/shell.spec.ts']

describe('with the manifests, every chosen file ran', () => {
  const ranAll = report([
    { id: 'a', project: 'small-phone', ran: true },
    { id: 'a', project: 'tablet', ran: true },
    { id: 'b', project: 'small-phone', ran: true },
  ])

  test('the list matches the manifest and everything ran: no gaps, and one empty piece among full ones is fine', () => {
    expect(findGaps(list, [ranAll, empty], six(manifest('some', both)))).toEqual([])
  })

  test('manifests that differ are a gap', () => {
    const other = manifest('some', both.slice(0, 1))
    const manifests = [...six(manifest('some', both)).slice(0, 5), other]
    expect(findGaps(list, [ranAll], manifests)).toContain(
      'the pieces chose different tests: piece 6 differs from piece 1',
    )
  })

  test('a list that holds a pair the manifest did not choose is a gap', () => {
    expect(findGaps(list, [ranAll], six(manifest('some', both.slice(0, 1))))).toContain(
      'the list has [tablet] › shell/tests/journeys/shell.spec.ts, which the manifest did not choose',
    )
  })

  test('a chosen pair the list leaves out is a gap', () => {
    const more = [...both, '[computer] › shell/tests/journeys/shell.spec.ts']
    expect(findGaps(list, [ranAll], six(manifest('some', more)))).toContain(
      'the manifest chose [computer] › shell/tests/journeys/shell.spec.ts, which is not in the list',
    )
  })

  test('a chosen file with no test that has a result is a gap', () => {
    const tabletNotRun = report([
      { id: 'a', project: 'small-phone', ran: true },
      { id: 'a', project: 'tablet', ran: false },
      { id: 'b', project: 'small-phone', ran: true },
    ])
    expect(findGaps(list, [tabletNotRun], six(manifest('some', both)))).toContain(
      '[tablet] › shell/tests/journeys/shell.spec.ts was chosen but no test in it has a result',
    )
  })

  test('mode "none" with something run is a gap', () => {
    expect(findGaps(empty, [ranAll], six(manifest('none', [])))).toContain(
      'the manifest chose no tests, but test a [small-phone] (shell/tests/journeys/shell.spec.ts:1) ran',
    )
  })

  test('six empty pieces in mode "none" pass', () => {
    expect(findGaps(empty, [empty, empty, empty, empty, empty, empty], six(manifest('none', [])))).toEqual([])
  })

  test('six empty pieces in mode "some" fail, as an empty list always did', () => {
    expect(findGaps(empty, [empty, empty, empty, empty, empty, empty], six(manifest('some', both)))).toContain(
      'the list has no tests',
    )
  })
})

// `browser-all` reads the reports folder and is told how many pieces there are, so a missing or extra file, or a
// manifest of another size, fails it instead of being read past (`2026-12-08-more-browser-pieces-design.md`, AC5).
// A manifest split into `count` pieces.
const sized = (count: number): Manifest => ({
  mode: 'some',
  why: ['test'],
  pairs: both,
  pieces: [both, ...Array.from({ length: count - 1 }, () => [])],
})

describe('the reports folder holds every piece, and only those', () => {
  const ranAll = report([
    { id: 'a', project: 'small-phone', ran: true },
    { id: 'a', project: 'tablet', ran: true },
    { id: 'b', project: 'small-phone', ran: true },
  ])

  // A folder as `browser-all` downloads it: the list, and for each piece its report, its alone report and manifest.
  function folder(count: number, change: (files: Map<string, unknown>) => void = () => {}): string {
    const files = new Map<string, unknown>([['list.json', list]])
    for (let piece = 1; piece <= count; piece++) {
      files.set(`piece-${piece}.json`, piece === 1 ? ranAll : empty)
      files.set(`piece-${piece}-alone.json`, empty)
      files.set(`manifest-${piece}.json`, sized(count))
    }
    change(files)
    const path = mkdtempSync(join(tmpdir(), 'reports-'))
    for (const [name, content] of files) writeFileSync(join(path, name), JSON.stringify(content))
    return path
  }

  test('a whole folder passes, and says how many pieces and reports it read', () => {
    const result = checkFolder(folder(10), 10)
    expect(result.gaps).toEqual([])
    expect(result.summary).toBe('All 3 browser tests ran once across 10 pieces (20 reports). Mode some: test')
  })

  test('the reports are read from the folder in piece order, the alone ones after', () => {
    expect(folderFiles('reports', 2)).toEqual({
      list: join('reports', 'list.json'),
      reports: [
        join('reports', 'piece-1.json'),
        join('reports', 'piece-2.json'),
        join('reports', 'piece-1-alone.json'),
        join('reports', 'piece-2-alone.json'),
      ],
      manifests: [join('reports', 'manifest-1.json'), join('reports', 'manifest-2.json')],
    })
  })

  for (const name of ['piece-7.json', 'piece-7-alone.json', 'manifest-7.json', 'list.json'])
    test(`a missing ${name} is a gap that names it`, () => {
      const result = checkFolder(
        folder(10, (files) => files.delete(name)),
        10,
      )
      expect(result.gaps).toContain(`${name} is missing`)
    })

  for (const name of ['piece-11.json', 'piece-11-alone.json', 'manifest-11.json'])
    test(`${name} beside 10 pieces is a gap that names it`, () => {
      const result = checkFolder(
        folder(10, (files) => files.set(name, empty)),
        10,
      )
      expect(result.gaps).toContain(`${name} is for a piece above 10`)
    })

  test('a manifest that split into another number of pieces is a gap', () => {
    const result = checkFolder(
      folder(10, (files) => files.set('manifest-4.json', sized(6))),
      10,
    )
    expect(result.gaps).toContain('manifest-4.json split the tests into 6 pieces, not 10')
  })

  for (const count of [0, -1, 1.5, Number.NaN])
    test(`${count} pieces is refused`, () => {
      expect(checkFolder(folder(1), count).gaps).toEqual([`--pieces ${count} is not a whole number of 1 or more`])
    })

  test('a folder of six read as six passes, so today’s run still checks', () => {
    expect(checkFolder(folder(6), 6).gaps).toEqual([])
  })
})
