import { expect, test } from 'bun:test'
import { type KeyValue, type State, createSaves } from '../../../src/index.ts'

// Step 5, criteria 1, 3, 4 and 9: a save's play time and picture, checked by core on the way in and the way out.

const memory = (): KeyValue & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  }
}
const state = (game: unknown, tick = 3): State<unknown> =>
  ({ tick, seed: 7, players: [{ id: 0 }], outcome: null, physics: null, game }) as unknown as State<unknown>
const clock = () => 1_700_000_000_000
const key = (slot: string) => `automata:my-game:save:${slot}`
const picture =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwg=='

/** A store that refuses any value longer than `limit` characters, as a full device does. */
const small = (limit: number): KeyValue & { data: Map<string, string> } => {
  const store = memory()
  return {
    ...store,
    set: (name, value) => {
      if (value.length > limit) throw new Error('QuotaExceededError')
      store.set(name, value)
    },
  }
}

test('a write with both facts reads them back from list() and aboutOf', () => {
  const saves = createSaves(memory(), 'my-game', clock)
  expect(saves.write('1', state({ stars: 2 }, 40), { played: 900, picture }).ok).toBe(true)
  expect(saves.list()).toEqual([{ slot: '1', savedAt: clock(), tick: 40, played: 900, picture }])
  expect(saves.aboutOf('1')).toEqual({ played: 900 })
})

test('played and picture sit beside the episode and what it carried', () => {
  const saves = createSaves(memory(), 'my-game', clock)
  saves.write('2', state({}), { episode: 'two', carried: { stars: 3 }, played: 12, picture })
  expect(saves.aboutOf('2')).toEqual({ episode: 'two', carried: { stars: 3 }, played: 12 })
})

test('a save without either is written byte for byte as today, and reads its tick as its play time', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('auto', state({ score: 4 }, 7))
  const today = JSON.stringify({
    format: 1,
    id: 'my-game-auto',
    game: 'my-game',
    savedAt: clock(),
    tick: 7,
    state: { tick: 7, seed: 7, players: [{ id: 0 }], outcome: null, physics: null, game: { score: 4 } },
  })
  expect(store.get(key('auto'))).toBe(today)
  expect(saves.list()).toEqual([{ slot: 'auto', savedAt: clock(), tick: 7, played: 7 }])
  expect(saves.aboutOf('auto')).toEqual({ played: 7 })
})

test('a bad played reads as the tick, on write and on read', () => {
  for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '12', null, {}, true]) {
    const store = memory()
    const saves = createSaves(store, 'my-game', clock)
    saves.write('1', state({}, 5), { played: bad as number })
    expect(JSON.parse(store.get(key('1')) ?? '{}')).not.toHaveProperty('played')
    const file = { format: 1, id: 'my-game-1', game: 'my-game', savedAt: 1, tick: 5, played: bad, state: state({}, 5) }
    store.set(key('2'), JSON.stringify(file))
    expect(saves.list().map((row) => row.played)).toEqual([5, 5])
    expect(saves.read('2').ok).toBe(true)
  }
})

test('played of 0 is kept: a save made on the first step has played nothing yet', () => {
  const saves = createSaves(memory(), 'my-game', clock)
  saves.write('1', state({}, 9), { played: 0 })
  expect(saves.list()[0]?.played).toBe(0)
})

test('a bad picture is dropped on write and on read, and the save still reads', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state({ a: 1 }), { picture: 'https://example.com/x.jpg' })
  expect(JSON.parse(store.get(key('1')) ?? '{}')).not.toHaveProperty('picture')
  const file = {
    format: 1,
    id: 'my-game-2',
    game: 'my-game',
    savedAt: 1,
    tick: 3,
    picture: 'https://example.com/x.jpg',
    state: state({ a: 2 }),
  }
  store.set(key('2'), JSON.stringify(file))
  const row = saves.list().find((entry) => entry.slot === '2')
  expect(row).toEqual({ slot: '2', savedAt: 1, tick: 3, played: 3 })
  expect(saves.read('2').ok).toBe(true)
})

test('a file brought in whose picture is an address loses it, and keeps the rest', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  const file = {
    format: 1,
    id: 'someone-else',
    game: 'my-game',
    savedAt: 1,
    tick: 3,
    played: 44,
    picture: 'https://example.com/tracker.gif',
    state: state({ a: 3 }),
  }
  expect(saves.importInto('3', JSON.stringify(file)).ok).toBe(true)
  const kept = JSON.parse(store.get(key('3')) ?? '{}')
  expect(kept).not.toHaveProperty('picture')
  expect(kept.played).toBe(44)
  expect(saves.list()).toEqual([{ slot: '3', savedAt: 1, tick: 3, played: 44 }])
})

test('a good picture travels through a copy to the device and back', () => {
  const from = createSaves(memory(), 'my-game', clock)
  const to = createSaves(memory(), 'my-game', clock)
  from.write('1', state({}), { played: 30, picture })
  expect(to.importInto('2', from.exportSlot('1')).ok).toBe(true)
  expect(to.list()).toEqual([{ slot: '2', savedAt: clock(), tick: 3, played: 30, picture }])
})

test('a store that refuses big values keeps the save without its picture', () => {
  const store = small(600)
  const saves = createSaves(store, 'my-game', clock)
  const written = saves.write('1', state({ s: 1 }), { played: 8, picture: picture + 'A'.repeat(800) })
  expect(written.ok).toBe(true)
  expect(saves.list()).toEqual([{ slot: '1', savedAt: clock(), tick: 3, played: 8 }])
  expect(saves.read('1').ok).toBe(true)
})

test('a store that refuses everything says the one sentence, and the old save is still there to read', () => {
  const store = small(Number.POSITIVE_INFINITY)
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state({ old: true }), { played: 2, picture })
  const before = store.get(key('1'))
  const full: KeyValue = {
    ...store,
    set: () => {
      throw new Error('full')
    },
  }
  const refusing = createSaves(full, 'my-game', clock)
  const written = refusing.write('1', state({ old: false }), { played: 9, picture })
  if (written.ok) throw new Error('should fail')
  expect(written.problems[0]?.message).toBe("This device can't keep saves right now.")
  expect(written.problems[0]?.fix).toBe('Free some space or leave private browsing, then try again.')
  expect(store.get(key('1'))).toBe(before)
  const read = saves.read('1')
  if (!read.ok) throw new Error('the old save should read')
  expect(read.value.game).toEqual({ old: true })
})

test('a write with no picture that fails is tried once, not twice', () => {
  let tries = 0
  const store: KeyValue = {
    get: () => null,
    set: () => {
      tries += 1
      throw new Error('full')
    },
    remove: () => {},
  }
  expect(createSaves(store, 'my-game', clock).write('1', state({})).ok).toBe(false)
  expect(tries).toBe(1)
})
