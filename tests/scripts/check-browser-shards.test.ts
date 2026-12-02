import { describe, expect, test } from 'bun:test'
import { findGaps, type Report } from '../../scripts/check-browser-shards.ts'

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
