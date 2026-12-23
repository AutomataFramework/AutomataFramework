// A game's own kinds are plain JSON Schema files listed in automata.json, checked per game (criterion 1).
import { expect, test } from 'bun:test'
import { content, createSimulationHost, loadGame } from '../../../src/index.ts'

const levelKind = {
  type: 'object',
  additionalProperties: false,
  required: ['sky', 'square', 'stars', 'mode'],
  properties: {
    sky: { type: 'string', pattern: '^#[0-9a-f]{6}$', examples: ['#101830'] },
    mode: { enum: ['easy', 'hard'] },
    tag: { const: 'night' },
    name: { type: 'string', minLength: 2, maxLength: 12 },
    square: {
      type: 'object',
      required: ['speed'],
      properties: {
        speed: { type: 'number', minimum: 1, maximum: 20, examples: [4] },
        count: { type: 'integer' },
      },
    },
    stars: { type: 'array', items: { type: 'number' }, minItems: 1, maxItems: 3, description: 'where the stars are' },
  },
}
const goodLevel = { sky: '#101830', mode: 'easy', square: { speed: 4 }, stars: [1, 2] }

type Files = Record<string, unknown>
const listedKinds = [{ kind: 'level', path: 'content/kinds/level.json' }]
const top = (kinds: unknown = listedKinds) => ({
  format: 1,
  id: 'my-game',
  name: 'My game',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  ...(kinds === 'none' ? {} : { kinds }),
  content: [{ id: 'level', kind: 'level', path: 'content/level.json' }],
  assets: [],
})
const game = (files: Files, kinds: unknown = listedKinds) => {
  const all: Files = {
    'automata.json': top(kinds),
    'content/kinds/level.json': levelKind,
    'content/level.json': { format: 1, id: 'level', kind: 'level', ...goodLevel },
    ...files,
  }
  const reads: string[] = []
  const read = async (path: string): Promise<string> => {
    reads.push(path)
    const value = all[path]
    if (value === undefined) throw new Error('missing')
    return typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  }
  return { read, reads }
}
const level = (change: object) => ({
  'content/level.json': { format: 1, id: 'level', kind: 'level', ...goodLevel, ...change },
})
/** The line, as the game reads `value`, of the `nth` row that holds `needle`. */
const lineWith = (value: unknown, needle: string, nth = 1): number => {
  const rows = JSON.stringify(value, null, 2).split('\n')
  return rows.flatMap((row, at) => (row.includes(needle) ? [at + 1] : []))[nth - 1] ?? 0
}
const messages = async (files: Files, kinds?: unknown) => {
  const result = await loadGame(game(files, kinds).read, createSimulationHost())
  return result.ok ? [] : result.problems.map((p) => `${p.file}:${p.line} ${p.message}`)
}

test('a level that fits its kind loads', async () => {
  const own = createSimulationHost()
  const result = await loadGame(game({}).read, own)
  expect(result.ok).toBe(true)
  expect(content<{ square: { speed: number } }>(own, 'level').square.speed).toBe(4)
})

test.each([
  ['type', { sky: 3 }, '"sky" should be text, not 3.'],
  ['integer', { square: { speed: 4, count: 2.5 } }, '"count" should be a whole number, not 2.5.'],
  ['properties', { square: { speed: 'fast' } }, '"speed" should be a number, not "fast".'],
  ['required', { square: {} }, '"speed" is missing from "square".'],
  ['additionalProperties', { sped: 4 }, '"sped" is not something a level file has.'],
  ['items', { stars: ['far'] }, 'Thing 1 in "stars" should be a number, not "far".'],
  ['minimum', { square: { speed: 0 } }, '"speed" is 0, but the least it can be is 1.'],
  ['maximum', { square: { speed: 40 } }, '"speed" is 40, but the most it can be is 20.'],
  ['minLength', { name: 'a' }, '"name" has 1 letter, but needs at least 2.'],
  ['maxLength', { name: 'a very long name' }, '"name" has 16 letters, but can have at most 12.'],
  ['minItems', { stars: [] }, '"stars" has 0 things, but needs at least 1.'],
  ['maxItems', { stars: [1, 2, 3, 4] }, '"stars" has 4 things, but can have at most 3.'],
  ['pattern', { sky: 'blue' }, '"sky" should look like "#101830", not "blue".'],
  ['enum', { mode: 'medium' }, '"mode" should be "easy" or "hard", not "medium".'],
  ['const', { tag: 'day' }, '"tag" should be "night", not "day".'],
])('the keyword %s refuses its breaking value', async (_keyword, change, message) => {
  const found = await messages(level(change))
  expect(found).toHaveLength(1)
  expect(found[0]).toContain(message)
  expect(found[0]).toStartWith('content/level.json:')
})

test('a kind file that uses a keyword the game cannot check is named with its line', async () => {
  const found = await messages({ 'content/kinds/level.json': { ...levelKind, oneOf: [] } })
  expect(found).toEqual([
    `content/kinds/level.json:${lineWith({ ...levelKind, oneOf: [] }, 'oneOf')} This file uses "oneOf", which the game cannot check yet.`,
  ])
})

test('the five mistakes about a kind file are each named on their line in automata.json', async () => {
  expect(await messages({ 'content/kinds/level.json': '{ "type": ' })).toEqual([
    `automata.json:${lineWith(top(), 'content/kinds/level.json')} content/kinds/level.json is not a file the game can read yet.`,
  ])
  const twice = [listedKinds[0], listedKinds[0]]
  expect(await messages({}, twice)).toEqual([
    `automata.json:${lineWith(top(twice), '"kind": "level"', 2)} The kind "level" is listed twice.`,
  ])
  const controls = [{ kind: 'controls', path: 'content/kinds/level.json' }]
  expect(await messages({}, controls)).toEqual([
    `automata.json:${lineWith(top(controls), '"controls"')} "controls" is a kind the framework already has.`,
  ])
  const outside = [{ kind: 'level', path: 'content/level-kind.json' }]
  expect(await messages({}, outside)).toEqual([
    `automata.json:${lineWith(top(outside), 'level-kind')} content/level-kind.json is not in content/kinds/.`,
  ])
  expect(await messages({ 'content/kinds/level.json': undefined })).toEqual([
    `automata.json:${lineWith(top(), 'content/kinds/level.json')} content/kinds/level.json is not there.`,
  ])
})

test('a kind the caller hands in may not be named again by the game', async () => {
  const result = await loadGame(
    game({}, [{ kind: 'screen', path: 'content/kinds/level.json' }]).read,
    createSimulationHost(),
    { kinds: { screen: (await import('zod')).z.object({}) } },
  )
  expect(result.ok ? [] : result.problems.map((p) => p.message)).toEqual([
    '"screen" is a kind the framework already has.',
  ])
})

/** Loads a game that also lists `content/thing.json`, a file of the kind "constructor" holding `value`. */
const loadWithThing = async (kinds: unknown, value: object) => {
  const { read } = game({ 'content/thing.json': { format: 1, id: 'thing', kind: 'constructor', ...value } }, kinds)
  const withThing = async (path: string): Promise<string> => {
    if (path !== 'automata.json') return read(path)
    const listed = JSON.parse(await read(path)) as { content: object[] }
    listed.content.push({ id: 'thing', kind: 'constructor', path: 'content/thing.json' })
    return JSON.stringify(listed, null, 2)
  }
  const result = await loadGame(withThing, createSimulationHost())
  return result.ok ? [] : result.problems.map((p) => p.message)
}

test('a kind named like a part of every object ("constructor") is just a name', async () => {
  const load = loadWithThing
  // Not listed as a kind: the file loads unchecked, as any kind the game has not listed.
  expect(await load('none', { anything: 1 })).toEqual([])
  // Listed once: it is neither "listed twice" nor "a kind the framework already has", and its file is checked.
  const own = [...listedKinds, { kind: 'constructor', path: 'content/kinds/level.json' }]
  expect(await load(own, goodLevel)).toEqual([])
  expect(await load(own, { ...goodLevel, mode: 'medium' })).toEqual([
    '"mode" should be "easy" or "hard", not "medium".',
  ])
})

test('a game that lists no kinds reads no kind file', async () => {
  const { read, reads } = game({}, 'none')
  expect((await loadGame(read, createSimulationHost())).ok).toBe(true)
  expect(reads).toEqual(['automata.json', 'content/level.json'])
})

test('two games on one page each check with their own level kind', async () => {
  const strict = { ...levelKind, properties: { ...levelKind.properties, mode: { enum: ['hard'] } } }
  const a = await loadGame(game({}).read, createSimulationHost())
  const b = await loadGame(game({ 'content/kinds/level.json': strict }).read, createSimulationHost())
  const again = await loadGame(game({}).read, createSimulationHost())
  expect([a.ok, b.ok, again.ok]).toEqual([true, false, true])
})
