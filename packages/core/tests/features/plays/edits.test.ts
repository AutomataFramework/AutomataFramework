import { afterEach, expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type AtomicOp,
  type Game,
  type Inputs,
  type SimulationHost,
  type Transaction,
  content,
  contentSet,
  createTimeTravel,
  engineFor,
  type Json,
  createSimulationHost,
  hostOf,
  kind,
  loadGame,
  random,
  recordPlay,
  replayPlay,
  set,
} from '../../../src/index.ts'

const yard = kind({
  name: 'yard',
  format: 1,
  path: 'content/{id}.json',
  schema: z.object({
    format: z.literal(1),
    id: z.string(),
    kind: z.literal('yard'),
    speed: z.number(),
    lives: z.number().default(3),
  }),
})
const file = 'content/yard.json'
type G = { x: number; lives: number; reloads: number }
const yardOf = (own: object) => content<{ speed: number; lives: number }>(hostOf(own), 'yard')
const game: Game<G> = {
  init: (_start, _world, own) => ({ x: 0, lives: content<{ lives: number }>(own, 'yard').lives, reloads: 0 }),
  update(state, _inputs, simulation) {
    state.game.x += yardOf(state).speed * random(simulation)
    return state
  },
  systems: { reload: [set('count', [(state) => void state.game.reloads++])] },
}
const hosts: SimulationHost[] = []
afterEach(() => {
  for (const own of hosts.splice(0)) own.destroy()
})
async function open() {
  const row = { id: 'yard', kind: 'yard', path: file }
  const manifest = { format: 1, id: 'game', name: 'Game', size: [1, 1], languages: ['en'], start: 'play', assets: [] }
  const files: Record<string, unknown> = {
    'automata.json': { ...manifest, content: [row] },
    [file]: { format: 1, id: 'yard', kind: 'yard', speed: 1 },
  }
  const own = createSimulationHost()
  hosts.push(own)
  const loaded = await loadGame(async (path) => JSON.stringify(files[path]), own, { kinds: { yard } })
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
  return own
}
const right: Inputs = [{ down: ['right'], sticks: {} }]
const edit = (id: string, ...ops: AtomicOp[]): Transaction => ({ id, base: 0, author: 'ann', label: id, ops })
const speed = (from: number, to: number): AtomicOp => ({ op: 'set', file, path: ['speed'], from, to })
const start = { players: 1, seed: 7 }

test('a play keeps the edits made while it was played, and a replay makes them at the same ticks', async () => {
  const recording = recordPlay(game, start, undefined, await open())
  // Before the first tick, the run begins again from the new files.
  expect(recording.edit(edit('lives', { op: 'set', file, path: ['lives'], to: 5 })).ok).toBe(true)
  for (let tick = 0; tick < 4; tick++) recording.push(right)
  expect(recording.edit(edit('fast', speed(1, 10))).ok).toBe(true)
  expect(recording.edit(edit('faster', speed(10, 20))).ok).toBe(true)
  for (let tick = 0; tick < 3; tick++) recording.push(right)
  expect(recording.edit(edit('late', speed(20, 1))).ok).toBe(true)
  const play = recording.finish()
  expect(play.edits?.map(({ tick, transaction }) => [tick, transaction.id])).toEqual([
    [0, 'lives'],
    [4, 'fast'],
    [4, 'faster'],
    [7, 'late'],
  ])
  const own = await open()
  const { hash } = contentSet(own)
  // The same host can play it again, because its content is put back.
  for (let time = 0; time < 2; time++) {
    const { state, same } = replayPlay(game, JSON.parse(JSON.stringify(play)), own)
    expect(same).toBe(true)
    expect(state.game).toMatchObject({ lives: 5, reloads: 3 })
    expect(contentSet(own).hash).toBe(hash)
  }
  const { edits: _edits, ...without } = play
  expect(replayPlay(game, without, own).same).toBe(false)
})

test('an edit that cannot be made changes nothing, and a replay of it is not the same play', async () => {
  const own = await open()
  const recording = recordPlay(game, start, undefined, own)
  recording.push(right)
  const { hash } = contentSet(own)
  expect(recording.edit(edit('stale', speed(4, 5)))).toMatchObject({ conflicts: [{ reason: 'stale-value', found: 1 }] })
  const text = recording.edit(edit('text', { ...speed(1, 1), to: 'fast' } as AtomicOp))
  expect(text).toMatchObject({ conflicts: [{ reason: 'invalid-result', path: ['speed'] }] })
  const row = { id: 'hill', kind: 'yard', path: 'content/hill.json' }
  const listed = edit('row', { op: 'insert', file: 'automata.json', path: ['content'], value: row, after: 'yard' })
  expect(recording.edit(listed)).toMatchObject({
    conflicts: [{ problems: [{ message: 'content/hill.json is not there.' }] }],
  })
  expect(contentSet(own).hash).toBe(hash)
  const play = recording.finish()
  expect(play).not.toHaveProperty('edits')
  const other = { ...play, edits: [{ tick: 0, transaction: edit('stale', speed(4, 5)) }] }
  expect(replayPlay(game, other, own).same).toBe(false)
})

test('a new file and its line in the manifest are one edit', async () => {
  const own = await open()
  const recording = recordPlay(game, start, undefined, own)
  recording.push(right)
  const value = { format: 1, id: 'hill', kind: 'yard', speed: 9 }
  const row = { id: 'hill', kind: 'yard', path: 'content/hill.json' }
  const both = edit(
    'hill',
    { op: 'insert', file: 'automata.json', path: ['content'], value: row, after: 'yard' },
    { op: 'createFile', file: 'content/hill.json', value },
  )
  expect(recording.edit(both).ok).toBe(true)
  expect(content<{ speed: number }>(own, 'hill').speed).toBe(9)
  expect(contentSet(own).ids(yard)).toEqual(['yard', 'hill'])
  recording.push(right)
  expect(replayPlay(game, recording.finish(), await open()).same).toBe(true)
})

test('seeking across edits restores the content at the memento and keeps the caller files', async () => {
  const definition = {
    kinds: [yard],
    start: () => ({ distance: 0 }),
    update(_game: object, simulation: import('../../../src/index.ts').Simulation<{ distance: number }>) {
      simulation.game.distance += simulation.content(yard, 'yard').speed
    },
  }
  const original = contentSet(await open())
  const { plan } = await engineFor(definition).build({ content: original })
  const recording = recordPlay(definition, start, undefined, await open())
  expect(recording.edit(edit('first', speed(1, 2))).ok).toBe(true)
  for (let tick = 0; tick < 34; tick++) recording.push(right)
  expect(recording.edit(edit('second', speed(2, 3))).ok).toBe(true)
  for (let tick = 0; tick < 37; tick++) recording.push(right)
  const play = recording.finish()
  using tool = createTimeTravel(plan, original, play as Json)
  const playback = await open()
  for (const tick of [71, 31, 70, 20, 71]) {
    tool.seek(tick)
    const replay = replayPlay(
      definition,
      { ...play, runs: [[tick, right]], edits: play.edits!.filter((one) => one.tick <= tick) },
      playback,
    )
    expect(tool.snapshot().hash).toBe(replay.hash)
  }
  expect(tool.play()).toEqual(play as Json)
  expect(original.get(yard, 'yard').speed).toBe(1)
})
