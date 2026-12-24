import { expect, test } from 'bun:test'
import { z } from 'zod'
import { checkFile, contentValue, createSimulationHost, kind, loadGame, readContent } from '../../../src/index.ts'

const header = { id: z.string(), kind: z.literal('door') }
const door = kind({
  name: 'door',
  format: 3,
  path: 'content/{id}.json',
  schema: z.strictObject({ format: z.literal(3), ...header, turn: z.number().max(180), open: z.boolean() }),
  upgrades: {
    1: (file) => ({ ...(file as object), turn: (file as { turn: number }).turn * 90 }),
    2: (file) => ({ ...(file as object), open: false }),
  },
})
const entry = { id: 'gate', kind: 'door', path: 'content/gate.json' }
const text = (data: object) => JSON.stringify({ format: 1, id: 'gate', kind: 'door', ...data }, null, 2)
const read = (data: object) => checkFile(text(data), entry, { door })

test('an older format is read forward one step at a time, and the newest one is read as it is', () => {
  const newest = { format: 3, id: 'gate', kind: 'door', turn: 90, open: false }
  expect(read({ turn: 1 })).toEqual({ ok: true, value: newest })
  expect(read({ format: 2, turn: 90 })).toEqual({ ok: true, value: newest })
  expect(read(newest)).toEqual({ ok: true, value: newest })
})

test('reading forward leaves the written data alone', () => {
  const written = Object.freeze({ format: 1, id: 'gate', kind: 'door', turn: 2 })
  expect(contentValue(door, written)).toMatchObject({ format: 3, turn: 180 })
  expect(written).toEqual({ format: 1, id: 'gate', kind: 'door', turn: 2 })
})

test('a newer format is refused on its own line before anything else is said', () => {
  expect(read({ format: 4, unknown: true })).toEqual({
    ok: false,
    problems: [
      {
        file: 'content/gate.json',
        line: 2,
        message: 'content/gate.json has format 4. This version reads format 3.',
        fix: 'Update the Framework to open it.',
      },
    ],
  })
})

test('a kind that is only a schema takes its newest format from that schema', () => {
  const plain = z.object({ format: z.literal(2), ...header })
  const check = (format: number) =>
    checkFile(text({ format }), entry, { door: { check: plain, own: false, shape: undefined } })
  expect(check(2).ok).toBe(true)
  const newer = check(3)
  expect(!newer.ok && newer.problems[0]!.message).toBe('content/gate.json has format 3. This version reads format 2.')
  const older = check(1)
  expect(!older.ok && older.problems[0]!.message).toBe('"format" should be 2, not 1.')
})

test('data in code may leave out its format only while format 1 can still be read', () => {
  expect(contentValue(door, { id: 'gate', kind: 'door', turn: 1 }).turn).toBe(90)
  const late = kind({ ...door, upgrades: { 2: door.upgrades![2]! } })
  const missing = readContent(late, { id: 'gate', kind: 'door', turn: 1 })
  expect(!missing.ok && missing.problems[0]).toMatchObject({ path: ['format'], message: '"format" is missing.' })
  const stuck = readContent(late, { format: 1, id: 'gate', kind: 'door', turn: 1 })
  expect(!stuck.ok && stuck.problems).toMatchObject([{ path: ['format'], message: '"format" should be 3, not 1.' }])
})

test('a mistake after an upgrade is reported on the line of the written field', () => {
  const result = read({ turn: 3 })
  expect(!result.ok && result.problems).toMatchObject([{ line: 5, message: expect.stringContaining('"turn"') }])
  expect(() => contentValue(door, { turn: 3, id: 'gate', kind: 'door' })).toThrow('Make it 180 or less.')
})

test('a kind explains its own findings, and a step at its newest format is refused', () => {
  const own = kind({
    ...door,
    explain: ({ path }, file) =>
      path[0] === 'turn' ? { message: `Written as ${(file as { turn: number }).turn}.`, fix: 'Turn less.' } : undefined,
  })
  expect(() => contentValue(own, { turn: 3, id: 'gate', kind: 'door' })).toThrow('Written as 3. Turn less.')
  expect(() => kind({ ...door, format: 2 })).toThrow('"door" has a step from format 2, but its newest is 2.')
  for (const from of ['0', '-1', '1.5', 'one', '3', '1e999', '01', '2.0', ' 2', '2e0'])
    expect(() => kind({ ...door, upgrades: { ...door.upgrades, [from]: (file: unknown) => file } })).toThrow(
      `"door" has a step from format ${from}, but its newest is 3.`,
    )
})

async function withKind(properties: object, level: object) {
  const files: Record<string, object> = {
    'automata.json': {
      format: 1,
      id: 'game',
      name: 'Game',
      size: [320, 180],
      languages: ['en'],
      start: 'play',
      kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
      content: [{ id: 'one', kind: 'level', path: 'content/one.json' }],
      assets: [],
    },
    'content/kinds/level.json': { type: 'object', additionalProperties: false, properties },
    'content/one.json': { format: 1, id: 'one', kind: 'level', ...level },
  }
  return loadGame(async (path) => JSON.stringify(files[path], null, 2), createSimulationHost())
}

test("a game's own kind may hold notes and defaults, and a broken button is named with its line", async () => {
  const speed = { type: 'number', default: 4, 'x-automata': { label: 'Speed', unit: 'metrePerSecond' } }
  const good = await withKind({ speed }, {})
  expect(good.ok && good.value.files.one).toEqual({ format: 1, id: 'one', kind: 'level', speed: 4 })
  const actions = [{ id: 'reset', label: 'Reset' }]
  const bad = await withKind({ speed: { ...speed, 'x-automata': { label: 'Speed', actions } } }, {})
  expect(!bad.ok && bad.problems).toEqual([
    {
      file: 'content/kinds/level.json',
      line: 11,
      message: 'A button needs exactly one of "tool" and "set".',
      fix: 'Name a command in "tool", or list values in "set".',
    },
  ])
})
