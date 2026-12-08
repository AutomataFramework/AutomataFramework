import { expect, test } from 'bun:test'
import { type KeyValue, type State, createSaves } from '../../../src/index.ts'

// Step 5, criterion 13a (D5): a person can delete a save, one slot at a time.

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

test('remove empties one slot and leaves the others as they were', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  for (const slot of ['auto', '1', '2', '3']) saves.write(slot, state(slot))
  const before = new Map(store.data)
  expect(saves.remove('2')).toEqual({ ok: true, value: true })
  expect(saves.list().map((row) => row.slot)).toEqual(['auto', '1', '3'])
  expect(saves.exportSlot('2')).toBe('')
  for (const slot of ['auto', '1', '3'])
    expect(store.get(`automata:my-game:save:${slot}`)).toBe(before.get(`automata:my-game:save:${slot}`) ?? null)
})

test('the Autosave can be removed like any other', () => {
  const saves = createSaves(memory(), 'my-game', clock)
  saves.write('auto', state('a'))
  saves.write('1', state('b'))
  expect(saves.remove('auto').ok).toBe(true)
  expect(saves.list().map((row) => row.slot)).toEqual(['1'])
})

test('removing an empty slot is fine and changes nothing', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('b'))
  expect(saves.remove('3').ok).toBe(true)
  expect(store.data.size).toBe(1)
})

test('an unknown slot is refused in plain words and nothing is removed', () => {
  const store = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('b'))
  for (const slot of ['9', '', 'probe', '../1']) {
    const removed = saves.remove(slot)
    if (removed.ok) throw new Error('should fail')
    expect(removed.problems[0]?.message).toBe(`There is no save slot "${slot}".`)
  }
  expect(store.data.size).toBe(1)
})

test('a store that throws gives a plain problem and never throws', () => {
  const store: KeyValue = {
    get: () => null,
    set: () => {},
    remove: () => {
      throw new Error('denied')
    },
  }
  const removed = createSaves(store, 'my-game', clock).remove('1')
  if (removed.ok) throw new Error('should fail')
  expect(removed.problems[0]?.message.length).toBeGreaterThan(0)
  expect(removed.problems[0]?.fix.length).toBeGreaterThan(0)
})
