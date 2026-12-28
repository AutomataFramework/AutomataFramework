import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  content,
  contentSet,
  createSimulationHost,
  kind,
  loadGame,
  replaceContent,
  takeReloaded,
} from '../../../src/index.ts'
import { snapshotOf, swapContent } from '../../../src/content-set/snapshot.ts'

const level = kind({
  name: 'level',
  format: 1,
  path: 'content/{id}.json',
  schema: z.object({ rooms: z.array(z.object({ doors: z.number().default(1) })) }),
})
const sky = kind({ name: 'sky', format: 1, path: 'skies/{id}.json', schema: z.object({ colour: z.string() }) })
const room = (id: string, doors?: unknown) => JSON.stringify({ format: 1, id, kind: 'level', rooms: [{ doors }] })

async function load(attributions?: readonly string[]) {
  const own = createSimulationHost()
  const entries = ['hall', 'hill', 'garden'].map((id) => ({
    id,
    kind: level.name,
    path: level.path.replace('{id}', id),
  }))
  const manifest = {
    format: 1,
    id: 'game',
    attributions,
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [...entries, { id: 'hull', kind: sky.name, path: 'skies/hull.json' }],
    assets: [],
  }
  const files = new Map(entries.map(({ id, path }) => [path, room(id)]))
  files.set('automata.json', JSON.stringify(manifest))
  files.set('skies/hull.json', JSON.stringify({ format: 1, id: 'hull', kind: 'sky', colour: 'grey' }))
  const loaded = await loadGame(async (path) => files.get(path)!, own, { kinds: { level, sky } })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  return { own, files: loaded.value.files, manifest: loaded.value.manifest }
}

test('exported credits reach the manifest without changing the simulation content hash', async () => {
  const plain = await load()
  const credited = await load(['Test walk, 2026'])
  expect(plain.manifest.attributions).toBeUndefined()
  expect(credited.manifest.attributions).toEqual(['Test walk, 2026'])
  expect(contentSet(credited.own).hash).toBe(contentSet(plain.own).hash)
})

test('typed and legacy reads share one deeply frozen value with schema defaults', async () => {
  const { own, files } = await load()
  const set = contentSet(own)
  const value = set.get(level, 'hall')
  expect(value.rooms[0]?.doors).toBe(1)
  expect(set.ids(level)).toEqual(['hall', 'hill', 'garden'])
  expect(set.ids(sky)).toEqual(['hull'])
  for (const item of [level, set, set.ids(level), value, value.rooms, value.rooms[0]])
    expect(Object.isFrozen(item)).toBe(true)
  expect(files['hall']).toBe(value)
  files['hall'] = null
  expect(content(own, 'hall')).toBe(value)
  expect(content(own, level, 'hall')).toBe(value)
  expect(content(own, sky, 'hull').colour).toBe('grey')
  expect(() => content(own, 'hll')).toThrow('No content file "hll" is loaded. Is it listed in automata.json?')
})

test('an unknown id suggests the nearest names of the requested kind', async () => {
  const { own } = await load()
  const set = contentSet(own)
  expect(() => set.get(level, 'hull')).toThrow('No level file "hull" is loaded. Closest names: "hall", "hill".')
  expect(() => set.get(sky, 'hall')).toThrow('No sky file "hall" is loaded. Closest names: "hull".')
  expect(() => set.get(level, 'constructor')).toThrow('No level file "constructor" is loaded.')
})

test('a failed edit keeps the set and a good edit leaves previous revisions readable', async () => {
  const { own, files } = await load()
  const before = contentSet(own)
  expect(replaceContent('hall', room('hall', 'two'), own).ok).toBe(false)
  expect(contentSet(own)).toBe(before)
  expect(takeReloaded(own)).toEqual([])
  expect(replaceContent('hall', room('hall', 2), own).ok).toBe(true)
  const after = contentSet(own)
  expect(after.revision).toBe(before.revision + 1)
  expect(after.hash).not.toBe(before.hash)
  expect(before.get(level, 'hall').rooms[0]?.doors).toBe(1)
  expect(after.get(level, 'hall').rooms[0]?.doors).toBe(2)
  expect(files['hall']).toBe(after.get(level, 'hall'))
  expect(replaceContent('hall', room('hall', 1), own).ok).toBe(true)
  expect(contentSet(own).hash).toBe(before.hash)
  expect(takeReloaded(own)).toEqual(['hall'])
})

test('swaps report added, removed and changed ids independent of JSON key order', () => {
  const entries = ['hall', 'hill', 'garden', 'gate'].map((id) => ({ id, kind: 'level' }))
  const files: Record<string, unknown> = { hall: { doors: 1, floor: 2 }, hill: 1, garden: 2 }
  const current = snapshotOf(entries, files, 1)
  const host = { current, files }
  const next = snapshotOf(entries, { hall: { floor: 2, doors: 1 }, hill: 2, gate: 3 }, 2)
  expect(swapContent(host, next)).toEqual(['hill', 'garden', 'gate'])
  expect(host.current).toBe(next)
  expect(host.files).toEqual(next.files)
  expect(current.ids(level)).toEqual(['hall', 'hill', 'garden'])
  expect(swapContent(host, next)).toEqual([])
})
