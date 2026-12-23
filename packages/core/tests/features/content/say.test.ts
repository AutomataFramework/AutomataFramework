// Every mistake in plain words (criterion 2): twelve broken files, and no word of the checker's own reaches a person.
import { expect, test } from 'bun:test'
import { createSimulationHost, loadGame } from '../../../src/index.ts'

const kind = {
  type: 'object',
  additionalProperties: false,
  required: ['sky', 'square', 'stars'],
  properties: {
    sky: { type: 'string', pattern: '^#[0-9a-f]{6}$', examples: ['#101830'] },
    mode: { enum: ['easy', 'hard'] },
    night: { type: 'boolean' },
    square: {
      type: 'object',
      required: ['speed', 'size'],
      properties: {
        speed: { type: 'number', minimum: 1, maximum: 20, examples: [4] },
        size: { type: 'integer', minimum: 10, maximum: 160 },
        name: { type: 'string', minLength: 1, examples: ['Bob'] },
      },
    },
    stars: { type: 'object', properties: { count: { type: 'integer', maximum: 12 } }, examples: [{ count: 3 }] },
    path: { type: 'array', items: { type: 'number' }, minItems: 1 },
  },
}
const good = { sky: '#101830', square: { speed: 4, size: 40 }, stars: { count: 3 } }
const wrap = (body: object) => JSON.stringify({ format: 1, id: 'level', kind: 'level', ...body }, null, 2)

/** Twelve broken level files, each with the sentence it must give. */
const broken: [string, string, string, string][] = [
  [
    'a word for a number',
    wrap({ ...good, square: { speed: 'fast', size: 40 } }),
    '"speed" should be a number, not "fast".',
    'Write it like 4, with no quotes.',
  ],
  [
    'a part for a whole number',
    wrap({ ...good, square: { speed: 4, size: 2.5 } }),
    '"size" should be a whole number, not 2.5.',
    '',
  ],
  [
    'too small',
    wrap({ ...good, square: { speed: 4, size: 4 } }),
    '"size" is 4, but the least it can be is 10.',
    'Make it 10 or more.',
  ],
  [
    'too big',
    wrap({ ...good, square: { speed: 4, size: 400 } }),
    '"size" is 400, but the most it can be is 160.',
    'Make it 160 or less.',
  ],
  ['not one of a list', wrap({ ...good, mode: 'medium' }), '"mode" should be "easy" or "hard", not "medium".', ''],
  ['not the right form', wrap({ ...good, sky: 'yellow' }), '"sky" should look like "#101830", not "yellow".', ''],
  ['missing', wrap({ ...good, square: { size: 40 } }), '"speed" is missing from "square".', 'Add "speed" to "square".'],
  [
    'not known, close to a name',
    wrap({ ...good, sly: 1 }),
    '"sly" is not something a level file has.',
    'Did you mean "sky"?',
  ],
  ['not known', wrap({ ...good, colour: 1 }), '"colour" is not something a level file has.', 'Take it out.'],
  [
    'not JSON',
    '{\n  "format": 1,\n  "id": "level"\n  "kind": "level"\n}',
    'This is not a file the game can read yet.',
    'Look for a missing comma, quote or bracket near line 4.',
  ],
  [
    'a list for a group, and text for true or false',
    wrap({ ...good, stars: [3], night: 'yes' }),
    '"night" should be true or false, not "yes".',
    '',
  ],
  [
    'an empty list and empty text',
    wrap({ ...good, path: [], square: { speed: 4, size: 40, name: '' } }),
    '"name" has 0 letters, but needs at least 1.',
    'Make it longer.',
  ],
]

const files = (level: string): Record<string, string> => ({
  'automata.json': JSON.stringify({
    format: 1,
    id: 'my-game',
    name: 'My game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
    content: [{ id: 'level', kind: 'level', path: 'content/level.json' }],
    assets: [],
  }),
  'content/kinds/level.json': JSON.stringify(kind),
  'content/level.json': level,
})
const problemsOf = async (level: string) => {
  const all = files(level)
  const result = await loadGame(
    async (path) => all[path] ?? Promise.reject(new Error('missing')),
    createSimulationHost(),
  )
  return result.ok ? [] : result.problems
}

test.each(broken)('%s is said in plain words with its fix', async (_name, level, message, fix) => {
  const found = await problemsOf(level)
  expect(found.map((p) => p.message)).toContain(message)
  expect(found.find((p) => p.message === message)?.fix).toBe(fix)
})

// "type" is a whole word only: "typed" is fine. Fails by itself on any sentence the table can make with one of them.
const banned = /\b(invalid|expected|received|schema|zod|type|undefined|NaN|object|array|string|boolean)\b/i

test('no sentence names a word of the checker, and each starts with a capital or a quote and ends with a full stop', async () => {
  const said: string[] = []
  for (const [, level] of broken)
    for (const p of await problemsOf(level)) said.push(p.message, ...(p.fix ? [p.fix] : []))
  expect(said.length).toBeGreaterThanOrEqual(broken.length)
  for (const sentence of said) {
    expect([sentence, banned.test(sentence)]).toEqual([sentence, false])
    expect([sentence, /^["A-Z]/.test(sentence) && /[.?]$/.test(sentence)]).toEqual([sentence, true])
  }
})

test('the banned-word check does catch a planted word', () => {
  expect(banned.test('Invalid input: expected number, received string')).toBe(true)
  expect(banned.test('"speed" should be a number, not "fast".')).toBe(false)
})

test('each mistake names the line where it is', async () => {
  const [found] = await problemsOf(wrap({ ...good, square: { speed: 'fast', size: 40 } }))
  expect(found).toMatchObject({ file: 'content/level.json', line: 7 })
})
