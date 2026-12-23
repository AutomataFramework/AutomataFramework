import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  content,
  loadGame as loadWith,
  loadEpisode,
  replaceContent,
} from '@automataframework/core'
import { life } from '../../../src/entries/life.ts'
import { levels } from '../../../src/entries/levels.ts'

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
    extensions: ['life', 'levels'],
    ...extra,
  })
const reader = (files: Record<string, string>) => async (path: string) => {
  const text = files[path]
  if (text === undefined) throw new Error('missing')
  return text
}

const room = (id: string, to: string, doors = true) =>
  JSON.stringify({
    format: 1,
    kind: 'places',
    id,
    checkpoints: [],
    signs: [],
    doors: doors ? [{ id: 'gate', position2D: { x: 1, y: 1 }, to, arrive: 'gate' }] : [],
  })

test('a live places edit cannot strand a door in another room', async () => {
  const own = createSimulationHost()
  const files = reader({
    'automata.json': manifest({ content: ['yard', 'hall'].map((id) => ({ kind: 'places', id, path: id + '.json' })) }),
    'yard.json': room('yard', 'hall'),
    'hall.json': room('hall', 'yard'),
  })
  expect((await loadWith(files, own, { extensions: [life, levels] })).ok).toBe(true)
  expect(replaceContent('hall', room('hall', 'yard', false), own)).toMatchObject({
    ok: false,
    problems: [{ file: 'yard.json' }],
  })
  expect(content<{ doors: unknown[] }>(own, 'hall').doors).toHaveLength(1)
  expect(replaceContent('hall', room('hall', 'hall'), own).ok).toBe(true)
})

test('a door into a deferred episode is checked when its destination loads', async () => {
  const own = createSimulationHost()
  const files = {
    'automata.json': manifest({
      content: [
        { id: 'episodes', kind: 'episodes', path: 'episodes.json' },
        { id: 'yard', kind: 'places', path: 'yard.json' },
        { id: 'hall', kind: 'places', path: 'hall.json', episode: 'two' },
      ],
    }),
    'episodes.json': JSON.stringify({
      format: 1,
      id: 'episodes',
      kind: 'episodes',
      episodes: [{ id: 'two', name: 'second', status: 'out' }],
      editions: [{ id: 'base', name: 'base', opens: [] }],
    }),
    'yard.json': room('yard', 'hall'),
    'hall.json': room('hall', 'yard', false),
  }
  const read = reader(files)
  expect((await loadWith(read, own, { later: true, extensions: [life, levels] })).ok).toBe(true)
  expect(await loadEpisode(read, 'two', own)).toMatchObject({ ok: false, problems: [{ file: 'yard.json' }] })
  expect(() => content(own, 'hall')).toThrow('not loaded')
  files['hall.json'] = room('hall', 'yard')
  expect((await loadEpisode(read, 'two', own)).ok).toBe(true)
})
