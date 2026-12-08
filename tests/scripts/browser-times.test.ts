import { describe, expect, test } from 'bun:test'
import { recordTimes, timesJson } from '../../scripts/browser-times.ts'

// A report shaped like Playwright's JSON reporter, with one spec per entry and one test per project.
function report(entries: { file: string; project: string; durations: number[] }[]) {
  return {
    suites: [
      {
        suites: [
          {
            specs: entries.map((entry) => ({
              file: entry.file,
              tests: [{ projectName: entry.project, results: entry.durations.map((duration) => ({ duration })) }],
            })),
          },
        ],
      },
    ],
  }
}

describe('the times main records', () => {
  test('sums each pair across its tests and pieces, in whole milliseconds', () => {
    const one = report([
      { file: 'shell/tests/journeys/look.spec.ts', project: 'tablet', durations: [1000.4] },
      { file: 'shell/tests/journeys/look.spec.ts', project: 'tablet', durations: [500] },
    ])
    const two = report([
      { file: 'shell/tests/journeys/look.spec.ts', project: 'small-phone', durations: [250] },
      { file: 'shell/tests/journeys/look.spec.ts', project: 'tablet', durations: [100] },
    ])
    expect(recordTimes([one, two, { suites: [] }])).toEqual({
      '[small-phone] › shell/tests/journeys/look.spec.ts': 250,
      '[tablet] › shell/tests/journeys/look.spec.ts': 1600,
    })
  })

  test('a test with no result adds nothing', () => {
    expect(
      recordTimes([
        report([{ file: 'art/tests/features/clean/clean.spec.ts', project: 'small-phone', durations: [] }]),
      ]),
    ).toEqual({
      '[small-phone] › art/tests/features/clean/clean.spec.ts': 0,
    })
  })

  test('the file is sorted JSON, and one past 500 KB is refused', () => {
    expect(timesJson({ b: 2, a: 1 })).toBe('{\n  "a": 1,\n  "b": 2\n}\n')
    const huge = Object.fromEntries(
      Array.from({ length: 20_000 }, (_, index) => [`[small-phone] › ${'x'.repeat(30)}${index}`, 1]),
    )
    expect(() => timesJson(huge)).toThrow('500 KB')
  })
})
