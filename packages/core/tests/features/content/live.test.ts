// A changed file taken live (criterion 4) and files read by episode (criterion 5).
import { expect, test } from 'bun:test'
import {
  Events,
  type Game,
  content,
  contentSet,
  createSimulationHost,
  defineGame,
  engineFor,
  episodeLoaded,
  gameFromPlan,
  hashState,
  loadEpisode,
  loadGame,
  newState,
  observe,
  replaceContent,
  runReload,
  set,
  sharedCache,
  step,
  takeReloaded,
} from '../../../src/index.ts'

const kind = { type: 'object', properties: { speed: { type: 'number' } } }
const level = (id: string, speed: number | string, at = id) =>
  JSON.stringify({ format: 1, id: at, kind: 'level', speed }, null, 2)
const episodes = JSON.stringify({
  format: 1,
  id: 'episodes',
  kind: 'episodes',
  episodes: [
    { id: 'one', name: 'one', status: 'out' },
    { id: 'two', name: 'two', status: 'out' },
  ],
  editions: [{ id: 'standard', name: 'standard', opens: [] }],
})

type Content = { id: string; kind: string; path: string; episode?: string }
const game = (listed: Content[], files: Record<string, string>, extra: object = {}) => {
  const all: Record<string, string> = {
    'automata.json': JSON.stringify(
      {
        format: 1,
        id: 'my-game',
        name: 'My game',
        size: [320, 180],
        languages: ['en'],
        start: 'play',
        kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
        content: listed,
        assets: [],
        ...extra,
      },
      null,
      2,
    ),
    'content/kinds/level.json': JSON.stringify(kind),
    ...files,
  }
  const reads: string[] = []
  const read = async (path: string): Promise<string> => {
    reads.push(path)
    await Promise.resolve()
    const text = all[path]
    if (text === undefined) throw new Error('missing')
    return text
  }
  return { read, reads, all }
}
const oneLevel = () =>
  game([{ id: 'level', kind: 'level', path: 'content/level.json' }], { 'content/level.json': level('level', 4) })
const speedOf = (own: ReturnType<typeof createSimulationHost>, id = 'level') =>
  content<{ speed: number }>(own, id).speed

test('a good change is read by content(id) and named once by takeReloaded', async () => {
  const own = createSimulationHost()
  await loadGame(oneLevel().read, own)
  expect(replaceContent('level', level('level', 9), own).ok).toBe(true)
  expect(speedOf(own)).toBe(9)
  expect(takeReloaded(own)).toEqual(['level'])
  expect(takeReloaded(own)).toEqual([])
})

test('a bad change keeps the old value and gives the problem with its line', async () => {
  const own = createSimulationHost()
  await loadGame(oneLevel().read, own)
  const result = replaceContent('level', level('level', 'fast'), own)
  expect(result).toMatchObject({ ok: false, problems: [{ file: 'content/level.json', line: 5 }] })
  expect(speedOf(own)).toBe(4)
  expect(takeReloaded(own)).toEqual([])
})

test('an id that is not listed, and text whose id or kind differs, are mistakes', async () => {
  const own = createSimulationHost()
  await loadGame(oneLevel().read, own)
  expect(replaceContent('other', level('other', 1), own).ok).toBe(false)
  expect(replaceContent('level', level('level', 1, 'other'), own).ok).toBe(false)
  expect(replaceContent('level', level('level', 1).replace('"kind": "level"', '"kind": "sky"'), own).ok).toBe(false)
  expect(speedOf(own)).toBe(4)
})

test('two changes before one take run the reload group once; a play with no change hashes as before', async () => {
  const own = createSimulationHost()
  await loadGame(oneLevel().read, own)
  let reloads = 0
  type Speed = { speed: number }
  const make = (): Game<Speed> => ({
    init: () => ({ speed: content<Speed>(own, 'level').speed }),
    update: (state) => state,
    systems: {
      reload: [
        set('reload', [(state) => ((reloads += 1), state.store.setKey('speed', content<Speed>(own, 'level').speed))]),
      ],
    },
  })
  const hashAfter = (changes: number) => {
    const playing = make()
    let state = newState(playing, { players: 1, seed: 7 }, own)
    for (let n = 0; n < changes; n++) replaceContent('level', level('level', 9 + n), own)
    const ids = takeReloaded(own)
    if (ids.length > 0) runReload(playing, state, ids)
    state = step(playing, state, [{ down: [], sticks: {} }])
    return { hash: hashState(state), speed: state.game.speed }
  }
  const plain = hashAfter(0)
  expect(reloads).toBe(0)
  const changed = hashAfter(2)
  expect(reloads).toBe(1)
  expect(changed.speed).toBe(10)
  replaceContent('level', level('level', 4), own)
  takeReloaded(own)
  expect(hashAfter(0)).toEqual(plain)
})

test('observers of contentReloaded hear the changed ids once, after what was worked out from the old files is gone', async () => {
  const own = createSimulationHost()
  await loadGame(oneLevel().read, own)
  const pace = sharedCache('pace', { create: () => ({ speed: speedOf(own) }) })
  const heard: { ids: readonly string[]; speed: number }[] = []
  const definition = defineGame({
    shared: [pace],
    observers: [
      observe(Events.contentReloaded, (simulation, { ids }) => {
        heard.push({ ids, speed: simulation.shared(pace).speed })
      }),
    ],
  })
  const { plan } = await engineFor(definition).build({ content: null })
  const playing = gameFromPlan(definition, plan)
  const state = newState(playing, { players: 1, seed: 7 }, own)
  replaceContent('level', level('level', 9), own)
  runReload(playing, state, takeReloaded(own))
  expect(heard).toEqual([{ ids: ['level'], speed: 9 }])
})

test('two contexts take their own changes', async () => {
  const a = createSimulationHost()
  const b = createSimulationHost()
  await loadGame(oneLevel().read, a)
  await loadGame(oneLevel().read, b)
  replaceContent('level', level('level', 9), a)
  expect([speedOf(a), speedOf(b)]).toEqual([9, 4])
  expect(takeReloaded(b)).toEqual([])
})

const inEpisodes = () =>
  game(
    [
      { id: 'episodes', kind: 'episodes', path: 'content/episodes.json' },
      { id: 'level', kind: 'level', path: 'content/level.json', episode: 'one' },
      { id: 'level-2', kind: 'level', path: 'content/level-2.json', episode: 'two' },
    ],
    {
      'content/episodes.json': episodes,
      'content/level.json': level('level', 4),
      'content/level-2.json': level('level-2', 6),
    },
  )

test('with later, an episode file is read only when its episode is asked for, once', async () => {
  const own = createSimulationHost()
  const { read, reads } = inEpisodes()
  expect((await loadGame(read, own, { later: true })).ok).toBe(true)
  expect(reads).toEqual(['automata.json', 'content/kinds/level.json', 'content/episodes.json'])
  expect(episodeLoaded('two', own)).toBe(false)
  const before = contentSet(own)
  expect(() => speedOf(own, 'level-2')).toThrow('"level-2" belongs to episode "two", which is not loaded yet.')
  const [first, second] = await Promise.all([loadEpisode(read, 'two', own), loadEpisode(read, 'two', own)])
  expect([first.ok, second.ok]).toEqual([true, true])
  await loadEpisode(read, 'two', own)
  expect(reads.filter((path) => path === 'content/level-2.json')).toHaveLength(1)
  expect(episodeLoaded('two', own)).toBe(true)
  expect(contentSet(own).revision).toBe(before.revision + 1)
  expect(contentSet(own).hash).not.toBe(before.hash)
  expect(speedOf(own, 'level-2')).toBe(6)
})

test('without later every file is read, as today, and loadEpisode reads nothing', async () => {
  const own = createSimulationHost()
  const { read, reads } = inEpisodes()
  expect((await loadGame(read, own)).ok).toBe(true)
  const before = reads.length
  expect((await loadEpisode(read, 'two', own)).ok).toBe(true)
  expect(reads).toHaveLength(before)
  expect(episodeLoaded('one', own)).toBe(true)
})

test('a game whose files name no episode reads the same files in the same order with later', async () => {
  const plain = oneLevel()
  const later = oneLevel()
  await loadGame(plain.read, createSimulationHost())
  await loadGame(later.read, createSimulationHost(), { later: true })
  expect(later.reads).toEqual(plain.reads)
})

test('an episode read that fails is forgotten, so the next ask reads again', async () => {
  const own = createSimulationHost()
  const files = inEpisodes()
  await loadGame(files.read, own, { later: true })
  const kept = files.all['content/level-2.json'] ?? ''
  delete files.all['content/level-2.json']
  expect((await loadEpisode(files.read, 'two', own)).ok).toBe(false)
  files.all['content/level-2.json'] = kept
  expect((await loadEpisode(files.read, 'two', own)).ok).toBe(true)
})

test('an episode the episodes file does not name, or one in a game with no episodes file, is named in automata.json', async () => {
  const unknown = game(
    [
      { id: 'episodes', kind: 'episodes', path: 'content/episodes.json' },
      { id: 'level', kind: 'level', path: 'content/level.json', episode: 'three' },
    ],
    { 'content/episodes.json': episodes, 'content/level.json': level('level', 4) },
  )
  const none = game([{ id: 'level', kind: 'level', path: 'content/level.json', episode: 'one' }], {
    'content/level.json': level('level', 4),
  })
  const said = async (files: ReturnType<typeof game>) => {
    const result = await loadGame(files.read, createSimulationHost(), { later: true })
    return result.ok ? [] : result.problems.map((p) => `${p.file} ${p.message}`)
  }
  expect(await said(unknown)).toEqual(['automata.json There is no episode "three" in the episodes file.'])
  expect(await said(none)).toEqual([
    'automata.json "level" names the episode "one", but the game has no episodes file.',
  ])
})
