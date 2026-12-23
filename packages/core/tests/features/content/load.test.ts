import { createSimulationHost } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import { z } from 'zod'
import { content, loadGame as loadWith } from '../../../src/index.ts'

const manifest = (extra: object = {}) =>
  JSON.stringify({
    format: 1,
    id: 'my-game',
    name: 'My game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [{ id: 'level', kind: 'level', path: 'content/level.json' }],
    assets: [],
    ...extra,
  })
const level = JSON.stringify({ format: 1, id: 'level', kind: 'level', goal: [10, 10] })

const reader = (files: Record<string, string>) => async (path: string) => {
  const text = files[path]
  if (text === undefined) throw new Error('missing')
  return text
}

// The level kind is handed in, as the shell hands its kinds.
const levelKind = { level: z.looseObject({ goal: z.tuple([z.number(), z.number()]) }) }
const loadGame: typeof loadWith = (read, into, options = {}) =>
  loadWith(read, into, { kinds: { ...levelKind, ...options.kinds }, ...options })

test('G47: a game with no screen settings loads both orientations and optional full screen', async () => {
  const result = await loadGame(reader({ 'automata.json': manifest(), 'content/level.json': level }))
  expect(result).toMatchObject({ ok: true, value: { manifest: { orientations: 'both', fullscreen: 'optional' } } })
})

for (const orientations of ['landscape', 'portrait', 'both'])
  for (const fullscreen of ['required', 'optional'])
    test(`G47: a game loads ${orientations} and ${fullscreen} full screen`, async () => {
      const files = { 'automata.json': manifest({ orientations, fullscreen }), 'content/level.json': level }
      expect(await loadGame(reader(files))).toMatchObject({
        ok: true,
        value: { manifest: { orientations, fullscreen } },
      })
    })

for (const fields of [
  { orientations: 'sideways' },
  { fullscreen: 'always' },
  { orientations: null },
  { fullscreen: true },
])
  test(`G47: the loader refuses ${JSON.stringify(fields)}`, async () => {
    const files = { 'automata.json': manifest(fields), 'content/level.json': level }
    expect(await loadGame(reader(files))).toMatchObject({ ok: false, problems: [{ file: 'automata.json' }] })
  })

test('a good game loads and its content is found by id', async () => {
  const own = createSimulationHost()
  const result = await loadGame(reader({ 'automata.json': manifest(), 'content/level.json': level }), own)
  expect(result.ok).toBe(true)
  expect(content<{ goal: number[] }>(own, 'level').goal).toEqual([10, 10])
})

test('a mistake in a listed file names the file, the line and the fix', async () => {
  const bad = '{\n  "format": 1,\n  "id": "level",\n  "kind": "level",\n  "goal": [10, "far"]\n}'
  const result = await loadGame(reader({ 'automata.json': manifest(), 'content/level.json': bad }))
  if (result.ok) throw new Error('should fail')
  expect(result.problems).toHaveLength(1)
  expect(result.problems[0]).toMatchObject({ file: 'content/level.json', line: 5 })
  expect(result.problems[0]?.message).toBe('Thing 2 in "goal" should be a number, not "far".')
})

test('kinds handed to loadGame check their files', async () => {
  const kinds = { level: z.looseObject({ goal: z.tuple([z.number(), z.number()]), sky: z.string() }) }
  const result = await loadGame(reader({ 'automata.json': manifest(), 'content/level.json': level }), undefined, {
    kinds,
  })
  expect(result).toMatchObject({ ok: false, problems: [{ file: 'content/level.json' }] })
})

test('a broken file gives the line where it broke', async () => {
  const result = await loadGame(
    reader({ 'automata.json': manifest(), 'content/level.json': '{\n "format": 1,\n "id": }' }),
  )
  expect(result).toMatchObject({ ok: false, problems: [{ file: 'content/level.json', line: 3 }] })
})

test('a listed file that is missing is blamed on its line in automata.json', async () => {
  const result = await loadGame(reader({ 'automata.json': manifest() }))
  expect(result).toMatchObject({ ok: false, problems: [{ file: 'automata.json' }] })
})

test('a file that is not listed is ignored, even if it is broken', async () => {
  const result = await loadGame(
    reader({ 'automata.json': manifest(), 'content/level.json': level, 'content/other.json': '{{{' }),
  )
  expect(result.ok).toBe(true)
})

test('a wrong automata.json says what is missing', async () => {
  const result = await loadGame(reader({ 'automata.json': JSON.stringify({ format: 1 }) }))
  if (result.ok) throw new Error('should fail')
  expect(result.problems.map((p) => p.message).join(' ')).toContain('"name" is missing')
})

test('a listed file that is not JSON is named with the JSON file to write instead', async () => {
  const result = await loadGame(
    reader({ 'automata.json': manifest({ content: [{ id: 'level', kind: 'level', path: 'content/level.toml' }] }) }),
  )
  expect(result).toMatchObject({
    ok: false,
    problems: [
      {
        file: 'automata.json',
        message: 'content/level.toml is not a JSON file.',
        fix: 'Write it as JSON, in content/level.json.',
      },
    ],
  })
})
