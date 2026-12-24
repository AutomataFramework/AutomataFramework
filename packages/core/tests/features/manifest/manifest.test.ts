import { expect, test } from 'bun:test'
import { contentValue, coreKinds, loadGame, readContent } from '../../../src/index.ts'

test('E5: a game without extensions loads an empty list', async () => {
  const result = await loadGame(async () =>
    JSON.stringify({
      format: 1,
      id: 'game',
      name: 'Game',
      size: [1, 1],
      languages: ['en'],
      start: 'play',
      content: [],
      assets: [],
    }),
  )
  expect(result).toMatchObject({ ok: true, value: { manifest: { extensions: [] } } })
})

const manifest = {
  format: 2,
  id: 'game',
  name: 'Game',
  size: [320, 180],
  languages: ['en', 'ar'],
  start: 'menu',
  content: [],
  assets: [],
}
const problems = (data: object) => {
  const read = readContent(coreKinds.manifest, { ...manifest, ...data }, { file: 'automata.json' })
  return read.ok ? [] : read.problems
}

test('F-2 format 2 names own kinds in a map, and takes targets, overrides, directions and uids', () => {
  const file = {
    ...manifest,
    uid: 'uid://f0ap4nrapkvoa',
    kinds: { level: 'content/kinds/level.json' },
    extensionTargets: { web: { talk: 'strip', maps: 'refuse' } },
    overrides: { mobile: { size: [160, 90], orientations: 'landscape' }, debug: { start: 'play' } },
    direction: { ar: 'rtl' },
    content: [{ id: 'one', uid: 'uid://4fhlc8ardjo9a', kind: 'level', path: 'content/one.json' }],
  }
  expect(contentValue(coreKinds.manifest, file)).toEqual({
    ...file,
    extensions: [],
    orientations: 'both',
    fullscreen: 'optional',
  } as never)
  expect(problems({ extensionTargets: { web: { talk: 'keep' } } })).toHaveLength(1)
  expect(problems({ direction: { ar: 'left' } })).toHaveLength(1)
  for (const key of ['content', 'assets', 'extensions', 'kinds', 'overrides', 'id', 'format'])
    expect(problems({ overrides: { mobile: { [key]: [] } } }), key).toHaveLength(1)
})

test('format 1 listed its own kinds, and one that is there twice is named on its own line', () => {
  const kinds = [
    { kind: 'level', path: 'content/kinds/level.json' },
    { kind: 'wave', path: 'content/kinds/wave.json' },
  ]
  const read = contentValue(coreKinds.manifest, { ...manifest, format: 1, kinds })
  expect(read.kinds).toEqual({ level: 'content/kinds/level.json', wave: 'content/kinds/wave.json' })
  expect(problems({ format: 1, kinds: [...kinds, kinds[0]] })).toEqual([
    {
      file: 'automata.json',
      path: ['kinds', 2, 'kind'],
      message: 'The kind "level" is listed twice.',
      fix: 'List each kind once.',
    },
  ])
})

test('F-19 messages are texts by name, or lists of cases, with no first lines', () => {
  const { schema, path } = coreKinds.messages
  expect(path).toBe('messages/{id}.json')
  const cases = [
    {
      declarations: ['input count', 'local plural = count: plural'],
      selectors: ['plural'],
      match: { 'plural=one': 'One coin', 'plural=other': '{count} coins' },
    },
  ]
  expect(schema.safeParse({ play: 'Play', coins: cases }).success).toBe(true)
  for (const bad of [{ play: 4 }, { coins: [{ match: { one: 1 } }] }, { coins: [{}] }, ['Play']])
    expect(schema.safeParse(bad).success).toBe(false)
})
