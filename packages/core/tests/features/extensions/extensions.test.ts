import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type Extension,
  type LinkCheck,
  actionCatalog,
  createSimulationHost,
  kindsOf,
  loadGame,
  replaceContent,
} from '../../../src/index.ts'

const game = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [1, 1],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}

test('E6: mismatched extensions point to the name or list before reading content', async () => {
  const trade = { name: 'trade', needs: ['items'] }
  const cases: [string[], Extension[], number, string][] = [
    [['items', 'items'], [{ name: 'items' }], 4, '"items" is listed twice.'],
    [['items'], [], 3, '"items" was listed but not supplied.'],
    [[], [trade], 2, '"trade" was supplied but not listed.'],
    [['trade'], [trade], 3, '"trade" needs "items".'],
  ]
  await Promise.all(
    cases.map(async ([names, extensions, line, message]) => {
      const text = JSON.stringify(
        { extensions: names, ...game, content: [{ id: 'one', kind: 'thing', path: 'one.json' }] },
        null,
        2,
      )
      const reads: string[] = []
      const result = await loadGame(
        async (path) => {
          reads.push(path)
          return text
        },
        undefined,
        { extensions },
      )
      expect(reads).toEqual(['automata.json'])
      expect(result).toEqual({
        ok: false,
        problems: [{ file: 'automata.json', line, message, fix: expect.stringMatching(/.+/) }],
      })
    }),
  )
})

test('E7: kinds and action names belong to one game', () => {
  const shape = z.object({})
  const one = { name: 'one', kinds: { thing: shape }, actions: { 'thing.use': shape }, prefixes: ['thing.'] }
  expect(kindsOf([one])).toEqual(kindsOf([one]))
  expect(() => kindsOf([one, { ...one, name: 'two' }])).toThrow('Two extensions define the "thing" kind.')
  expect(kindsOf([])).toEqual({})
  for (let attempt = 0; attempt < 2; attempt++) {
    const actions = actionCatalog([one])
    expect(actions.shapes).toEqual(one.actions)
    expect(actions.prefixes).toEqual(one.prefixes)
    expect(actions.nearest('thing.us')).toBe('thing.use')
  }
  expect(actionCatalog([]).nearest('thing.us')).toBeUndefined()
})

const file = (value: unknown) => JSON.stringify({ format: 1, id: 'one', kind: 'thing', value })

test('extension schemas and every link check run on load and live edits', async () => {
  const calls: string[] = []
  const link = (name: string): LinkCheck => ({
    kind: 'thing',
    locate(_file, lineOf) {
      calls.push(name + lineOf(['value']))
    },
    problems() {
      calls.push(name)
      return []
    },
  })
  const extension = { name: 'things', kinds: { thing: z.object({ value: z.number() }) }, links: [link('a'), link('b')] }
  const manifest = { ...game, extensions: ['things'], content: [{ id: 'one', kind: 'thing', path: 'one.json' }] }
  const own = createSimulationHost()
  const result = await loadGame(async (path) => (path === 'automata.json' ? JSON.stringify(manifest) : file(1)), own, {
    extensions: [extension],
  })
  expect(result.ok).toBe(true)
  expect(replaceContent('one', file('bad'), own).ok).toBe(false)
  expect(replaceContent('one', file(2), own).ok).toBe(true)
  expect(calls).toEqual(['a1', 'b1', 'a', 'b', 'a1', 'b1', 'a', 'b'])
})

test('two contexts keep different schemas and collect all live link failures', async () => {
  const strict = createSimulationHost()
  const plain = createSimulationHost()
  const content = [{ id: 'one', kind: 'thing', path: 'one.json' }]
  const links = ['first', 'second'].map((message): LinkCheck => ({
    kind: 'thing',
    locate() {},
    problems({ files }) {
      return (files['one'] as { value: number }).value === 2
        ? [{ file: 'one.json', line: 1, message, fix: 'Change it.' }]
        : []
    },
  }))
  const extension = { name: 'things', kinds: { thing: z.object({ value: z.number() }) }, links }
  await Promise.all(
    [strict, plain].map(async (own) => {
      const extensions = own === strict ? [extension] : []
      const manifest = { ...game, content, extensions: extensions.map((one) => one.name) }
      expect(
        (
          await loadGame(async (path) => (path === 'automata.json' ? JSON.stringify(manifest) : file(1)), own, {
            extensions,
          })
        ).ok,
      ).toBe(true)
    }),
  )
  expect(replaceContent('one', file('text'), plain).ok).toBe(true)
  expect(replaceContent('one', file('text'), strict).ok).toBe(false)
  expect(replaceContent('one', file(2), strict)).toMatchObject({
    ok: false,
    problems: [{ message: 'first' }, { message: 'second' }],
  })
  expect(replaceContent('one', file(2), plain).ok).toBe(true)
})

for (const kind of ['dialogue', 'sequence', 'found', 'tips', 'difficulty']) {
  test('C35 loadGame reserves ' + kind + ' even before opt-in', async () => {
    const text = JSON.stringify({ ...game, kinds: [{ kind, path: 'content/kinds/one.json' }] })
    expect(await loadGame(async () => text)).toMatchObject({
      ok: false,
      problems: [{ file: 'automata.json', message: `"${kind}" is a kind the framework already has.` }],
    })
  })
}
