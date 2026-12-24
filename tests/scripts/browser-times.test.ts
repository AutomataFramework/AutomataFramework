import { describe, expect, spyOn, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { earlierTimes, recordTimes, timesFromFolder, timesJson } from '../../scripts/browser-times.ts'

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

function record(environment: Record<string, string>) {
  const reports = folder(1)
  const out = join(reports, 'times.json')
  const args = ['scripts/browser-times.ts', out, '--reports', reports, '--pieces', '1', '--base-env', 'EARLIER']
  const run = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...environment } })
  expect(run.stderr).not.toContain('Usage')
  expect(run.status).toBe(0)
  return JSON.parse(readFileSync(out, 'utf8')) as Record<string, number>
}

describe('a sized run keeps the times of the pairs it skipped', () => {
  const measured = '[tablet] › shell/tests/journeys/piece-1.spec.ts'
  const skipped = '[tablet] › core/tests/features/audio/audio.spec.ts'
  test('its own times win, and a skipped pair keeps its earlier one', () => {
    const times = record({ EARLIER: JSON.stringify({ [measured]: 900, [skipped]: 700 }) })
    expect(times).toMatchObject({ [measured]: 1, [skipped]: 700 })
    expect(Object.keys(times)).toHaveLength(3)
  })

  test('with nothing recorded before, only its own times are written', () => {
    expect(Object.keys(record({ EARLIER: '' }))).toHaveLength(2)
  })

  test('earlier times that cannot be read are dropped, and so is one that is not a number', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    for (const text of ['unreadable', '[1]', 'null', '3']) expect(earlierTimes(text)).toEqual({})
    expect(warn).toHaveBeenCalledTimes(4)
    warn.mockRestore()
    expect(earlierTimes(undefined)).toEqual({})
    expect(earlierTimes('{"a":1,"b":"slow"}')).toEqual({ a: 1 })
  })

  test('an option with no variable name is refused', () => {
    const run = spawnSync('node', ['scripts/browser-times.ts', 'out.json', 'one.json', '--base-env'], {
      encoding: 'utf8',
    })
    expect(run.status).toBe(1)
    expect(run.stderr).toContain('Usage')
  })
})
