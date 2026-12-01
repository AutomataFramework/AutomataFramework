// The feature map (`docs/superpowers/features.md`) is the reviewer's and the walker's list of journeys. Each row
// names the test that proves its journey; this fails when a row has no test, or names a test that is not there.
import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

type Row = { journey: string; file: string; title: string }

/** The journey rows of a feature map: every table row whose test file is written in backticks. */
function rowsOf(text: string): Row[] {
  return text
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*(Journey|-)/.test(line))
    .map((line) => {
      const [journey = '', file = '', title = ''] = line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim())
      return { journey, file: file.replace(/^`|`$/g, ''), title: title.replace(/^"|"$/g, '') }
    })
}

/** What is wrong with each row, as plain sentences: a journey with no test, or a test that is not where it says. */
function mapProblems(rows: Row[], read: (path: string) => string | undefined): string[] {
  return rows.flatMap(({ journey, file, title }) => {
    if (!journey) return [`A row has no journey: ${file} ${title}`]
    if (!file || !title) return [`"${journey}" has no test.`]
    const source = read(file)
    if (source === undefined) return [`"${journey}" names ${file}, which is not there.`]
    return source.includes(title) ? [] : [`"${journey}" names the test "${title}", which ${file} does not have.`]
  })
}

const root = join(import.meta.dir, '..')
const readAt = (path: string): string | undefined =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), 'utf8') : undefined

test('a row with no test, a missing file or a missing title is named', () => {
  const rows = rowsOf(
    [
      '| Journey | Test file | Test |',
      '| --- | --- | --- |',
      '| plays | `a.spec.ts` | "plays the game" |',
      '| no test | | |',
      '| gone | `b.spec.ts` | "anything" |',
      '| renamed | `a.spec.ts` | "an old title" |',
    ].join('\n'),
  )
  const files: Record<string, string> = { 'a.spec.ts': "test('plays the game', () => {})" }
  expect(mapProblems(rows, (path) => files[path])).toEqual([
    '"no test" has no test.',
    '"gone" names b.spec.ts, which is not there.',
    '"renamed" names the test "an old title", which a.spec.ts does not have.',
  ])
})

test('every journey on the feature map has a test that is there', () => {
  const map = readAt('docs/superpowers/features.md')
  expect(map).toBeDefined()
  const rows = rowsOf(map ?? '')
  expect(rows.length).toBeGreaterThan(0)
  expect(mapProblems(rows, readAt)).toEqual([])
})
