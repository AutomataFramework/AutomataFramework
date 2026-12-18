import { expect, test } from 'bun:test'
import { createSaves, hashState, type State } from '@automataframework/core'
import { savedSeats } from '../../../src/features/flow/saved-seats.ts'

test('saved devices travel with the slot outside the hashed state, including gaps and old saves', () => {
  const data = new Map<string, string>()
  const saves = createSaves(
    {
      get: (key) => data.get(key) ?? null,
      set: (key, value) => void data.set(key, value),
      remove: (key) => void data.delete(key),
    },
    'test',
    () => 42,
  )
  const state = {
    tick: 2,
    seed: 1,
    players: [{ id: 0 }, { id: 2 }],
    places: 4,
    outcome: null,
    physics: null,
    game: {},
  } as unknown as State<unknown>
  const hash = hashState(state)
  const seats = savedSeats(state, [{ pad: 3 }, { keys: 0 }, { keys: 1 }])
  expect(seats).toEqual([{ pad: 3 }, null, { keys: 1 }, null])
  expect(saves.write('1', state, { seats }).ok).toBe(true)
  expect(saves.aboutOf('1').seats).toEqual(seats)
  expect(JSON.parse(saves.exportSlot('1')).state).not.toHaveProperty('seats')
  const loaded = saves.read('1')
  if (!loaded.ok) throw Error('save did not load')
  expect(hashState(loaded.value)).toBe(hash)
  for (const [key, value] of data) data.set(key, value.replace(JSON.stringify(seats), '[{"pad":"bad"}]'))
  expect(saves.aboutOf('1').seats).toBeUndefined()
  expect(saves.read('1').ok).toBe(true)
  saves.write('1', state)
  expect(saves.aboutOf('1').seats).toBeUndefined()
  expect(savedSeats(state)).toEqual([{}, null, {}, null])
})
