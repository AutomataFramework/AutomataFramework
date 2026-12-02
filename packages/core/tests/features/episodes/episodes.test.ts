import { expect, test } from 'bun:test'
import { type Episodes, editionOf, episodesSchema, isOpen, loadGame, nextAfter } from '../../../src/index.ts'
import { defineKind } from '../../../src/index.ts'

const file = (extra: Partial<Episodes> = {}): Episodes => ({
  format: 1,
  id: 'episodes',
  kind: 'episodes',
  episodes: [
    { id: 'one', name: 'episodeOne', status: 'out' },
    { id: 'two', name: 'episodeTwo', status: 'locked' },
    { id: 'three', name: 'episodeThree', status: 'coming-soon' },
  ],
  editions: [
    { id: 'standard', name: 'standardEdition', opens: [] },
    { id: 'ultimate', name: 'ultimateEdition', opens: ['two', 'three'] },
  ],
  ...extra,
})
const at = (id: string) => file().episodes.find((e) => e.id === id) as Episodes['episodes'][number]
const edition = (id: string) => file().editions.find((e) => e.id === id) as Episodes['editions'][number]

test('every status against an edition that opens it and one that does not', () => {
  const rows = ['one', 'two', 'three'].flatMap((episode) =>
    ['standard', 'ultimate'].map((name) => [episode, name, isOpen(edition(name), at(episode))]),
  )
  expect(rows).toEqual([
    // Out is open in every edition.
    ['one', 'standard', true],
    ['one', 'ultimate', true],
    // Locked is open only where the edition opens it.
    ['two', 'standard', false],
    ['two', 'ultimate', true],
    // Coming soon is never open, even in an edition that lists it.
    ['three', 'standard', false],
    ['three', 'ultimate', false],
  ])
})

test('the next episode follows the list, and the last has none', () => {
  expect(nextAfter(file(), 'one')?.id).toBe('two')
  expect(nextAfter(file(), 'two')?.id).toBe('three')
  expect(nextAfter(file(), 'three')).toBeUndefined()
  expect(nextAfter(file(), 'nope')).toBeUndefined()
})

test('the edition is the one named, else the first; a name the file does not have is a plain problem', () => {
  expect(editionOf(file(), 'ultimate')).toMatchObject({ ok: true, value: { id: 'ultimate' } })
  expect(editionOf(file(), undefined)).toMatchObject({ ok: true, value: { id: 'standard' } })
  const wrong = editionOf(file(), 'deluxe')
  if (wrong.ok) throw new Error('should fail')
  expect(wrong.problems[0]?.message).toBe('There is no edition "deluxe" in the episodes file.')
  expect(wrong.problems[0]?.fix).toBe('Use one of: standard, ultimate.')
})

test('a good file passes the schema', () => {
  expect(episodesSchema.safeParse(file()).success).toBe(true)
})

// The cases that change the episodes keep one edition that opens nothing, so only the mistake under test is found.
const plain = [{ id: 'standard', name: 'standardEdition', opens: [] }]
const mistakes: [string, Partial<Episodes> | Record<string, unknown>, string][] = [
  [
    'a repeated episode id',
    {
      episodes: [
        { id: 'one', name: 'a', status: 'out' },
        { id: 'one', name: 'b', status: 'out' },
      ],
      editions: plain,
    },
    'episodes.1.id',
  ],
  [
    'a repeated edition id',
    {
      editions: [
        { id: 'standard', name: 'a', opens: [] },
        { id: 'standard', name: 'b', opens: [] },
      ],
    },
    'editions.1.id',
  ],
  [
    'an edition opening an episode the file does not have',
    { editions: [{ id: 'standard', name: 'a', opens: ['four'] }] },
    'editions.0.opens.0',
  ],
  ['an unknown status', { episodes: [{ id: 'one', name: 'a', status: 'soon' }], editions: plain }, 'episodes.0.status'],
  ['no editions', { editions: [] }, 'editions'],
  ['no episodes', { episodes: [], editions: plain }, 'episodes'],
]

for (const [what, change, path] of mistakes)
  test(`${what} is one plain problem at "${path}"`, () => {
    const checked = episodesSchema.safeParse({ ...file(), ...change })
    if (checked.success) throw new Error('should fail')
    expect(checked.error.issues.map((issue) => issue.path.join('.'))).toEqual([path])
  })

test('a mistake in an episodes file is named with its file and line when the game loads', async () => {
  defineKind('episodes', episodesSchema)
  const manifest = JSON.stringify({
    format: 1,
    id: 'my-game',
    name: 'My game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [{ id: 'episodes', kind: 'episodes', path: 'content/episodes.json' }],
    assets: [],
  })
  const bad = JSON.stringify(
    { ...file(), editions: [{ id: 'standard', name: 'standardEdition', opens: ['four'] }] },
    null,
    2,
  )
  const files: Record<string, string> = { 'automata.json': manifest, 'content/episodes.json': bad }
  const result = await loadGame(async (path) => files[path] ?? Promise.reject(new Error('missing')))
  if (result.ok) throw new Error('should fail')
  expect(result.problems).toHaveLength(1)
  const line = bad.split('\n').findIndex((l) => l.includes('"four"')) + 1
  expect(result.problems[0]).toMatchObject({ file: 'content/episodes.json', line })
  expect(result.problems[0]?.message).toContain('"four"')
})
