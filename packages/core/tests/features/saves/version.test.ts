import { expect, test } from 'bun:test'
import { type KeyValue, type State, addVersionStep, createCarry, createSaves } from '../../../src/index.ts'

const memory = (): KeyValue & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  }
}
const state = (game: unknown): State<unknown> =>
  ({ tick: 3, seed: 7, players: [{ id: 0 }], outcome: null, physics: null, game }) as unknown as State<unknown>
const clock = () => 1_700_000_000_000

// Version 2 of a made-up game counts "coins" where version 1 said "gold"; version 3 changed nothing the save holds.
addVersionStep('version-test', 'game', 1, (old) => {
  const { gold, ...rest } = old as { gold: number }
  return { ...rest, coins: gold }
})
addVersionStep('version-test', 'carry', 1, (old) => ({ ...(old as object), from: 'version 1' }))

test('a newer game reads an older save after its steps, and a version with no step changes nothing', () => {
  const store = memory()
  createSaves(store, 'version-test', clock).write('1', state({ gold: 5, name: 'Ann' }))
  for (const version of [2, 3]) {
    const read = createSaves(store, 'version-test', clock, version).read('1')
    if (!read.ok) throw new Error(read.problems[0]?.message)
    expect(read.value.game).toEqual({ name: 'Ann', coins: 5 })
  }
})

test('a save from a newer version of the game is refused in plain words', () => {
  const store = memory()
  createSaves(store, 'version-test', clock, 3).write('1', state({ coins: 1 }))
  const read = createSaves(store, 'version-test', clock, 2).read('1')
  if (read.ok) throw new Error('should fail')
  expect(read.problems[0]?.message).toBe('This save is from a newer version of the game.')
  expect(read.problems[0]?.fix).toBe('Update the game, then try again.')
})

test('a save made before saves had a version reads as version 1', () => {
  const store = memory()
  const old = { format: 1, id: 'version-test-1', game: 'version-test', savedAt: 1, tick: 3, state: state({ gold: 2 }) }
  store.set('automata:version-test:save:1', JSON.stringify(old))
  const read = createSaves(store, 'version-test', clock, 2).read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ coins: 2 })
})

test('a save remembers its episode, and one with none has none', () => {
  const saves = createSaves(memory(), 'version-test', clock)
  saves.write('1', state({}), 'two')
  saves.write('2', state({}))
  expect(saves.episodeOf('1')).toBe('two')
  expect(saves.episodeOf('2')).toBeUndefined()
  expect(saves.episodeOf('3')).toBeUndefined()
})

test('what an episode carries is taken by the next, moved forward to the running version', () => {
  const store = memory()
  const ran = createCarry(store, 'version-test', 1)
  expect(ran.keep('one', { stars: 3 }).ok).toBe(true)
  expect(createCarry(store, 'version-test', 1).take('one')).toEqual({ ok: true, value: { stars: 3 } })
  expect(createCarry(store, 'version-test', 2).take('one')).toEqual({
    ok: true,
    value: { stars: 3, from: 'version 1' },
  })
})

test('nothing carried is undefined, a newer carry is refused, and a damaged one is a plain problem', () => {
  const store = memory()
  expect(createCarry(store, 'version-test', 1).take('one')).toEqual({ ok: true, value: undefined })
  createCarry(store, 'version-test', 4).keep('one', { stars: 1 })
  const newer = createCarry(store, 'version-test', 2).take('one')
  if (newer.ok) throw new Error('should fail')
  expect(newer.problems[0]?.fix).toBe('Update the game, then try again.')
  store.set('automata:version-test:carry:two', '{"format"')
  expect(createCarry(store, 'version-test', 1).take('two').ok).toBe(false)
})

test('a store that refuses to keep the carry is a plain problem, not a throw', () => {
  const store: KeyValue = {
    get: () => null,
    set: () => {
      throw new Error('full')
    },
    remove: () => {},
  }
  const kept = createCarry(store, 'version-test', 1).keep('one', {})
  if (kept.ok) throw new Error('should fail')
  expect(kept.problems[0]?.message).toBe("This device can't keep saves right now.")
})
