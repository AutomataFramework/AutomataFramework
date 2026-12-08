import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { recordTimes, timesFromFolder, timesJson } from '../../scripts/browser-times.ts'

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

// A reports folder of `count` pieces, each with one pair in its report and one in its alone report.
function folder(count: number): string {
  const path = mkdtempSync(join(tmpdir(), 'times-'))
  for (let piece = 1; piece <= count; piece++) {
    const file = `shell/tests/journeys/piece-${piece}.spec.ts`
    writeFileSync(
      join(path, `piece-${piece}.json`),
      JSON.stringify(report([{ file, project: 'tablet', durations: [piece] }])),
    )
    writeFileSync(
      join(path, `piece-${piece}-alone.json`),
      JSON.stringify(report([{ file, project: 'computer', durations: [10] }])),
    )
  }
  return path
}

describe('the times are read from the reports folder for the number of pieces', () => {
  test('every piece and its alone report, for exactly the number given', () => {
    const times = timesFromFolder(folder(10), 10)
    expect(Object.keys(times)).toHaveLength(20)
    expect(times['[tablet] › shell/tests/journeys/piece-10.spec.ts']).toBe(10)
    expect(times['[computer] › shell/tests/journeys/piece-1.spec.ts']).toBe(10)
  })

  test('a missing report fails, naming it', () => {
    expect(() => timesFromFolder(folder(6), 10)).toThrow('piece-7.json is missing')
  })

  test('a count that is not a whole number of 1 or more fails', () => {
    expect(() => timesFromFolder(folder(1), 0)).toThrow('--pieces 0')
  })
})
