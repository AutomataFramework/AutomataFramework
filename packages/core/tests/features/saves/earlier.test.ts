import { expect, test } from 'bun:test'
import {
  type KeyValue,
  type State,
  createEngine,
  createSimulationHost,
  type Engine,
  createSaves,
  hashState,
  slots,
} from '../../../src/index.ts'
import { forAll } from '../../lib/property.ts'

// Step 10, criteria 2 and 3: each slot keeps the save before its newest, offered only when the newest is damaged.

/** A store in memory that counts its reads and writes, and refuses the writes it is told to (by their number). */
async function hostFor(engine: Engine) {
  const host = createSimulationHost()
  host.plan = (await engine.build()).plan
  return host
}
const memory = (refuse: (set: number) => boolean = () => false) => {
  const data = new Map<string, string>()
  const counts = { gets: 0, sets: 0 }
  const store: KeyValue = {
    get: (key) => {
      counts.gets += 1
      return data.get(key) ?? null
    },
    set: (key, value) => {
      counts.sets += 1
      if (refuse(counts.sets)) throw new Error('refused')
      data.set(key, value)
    },
    remove: (key) => void data.delete(key),
  }
  return { store, data, counts }
}
const state = (game: unknown, tick = 3): State<unknown> =>
  ({ tick, seed: 7, players: [{ id: 0 }], outcome: null, physics: null, game }) as unknown as State<unknown>
let time = 1_700_000_000_000
const clock = () => time
const key = (slot: string) => `automata:my-game:save:${slot}`
const before = (slot: string) => `${key(slot)}:before`
const damage = (data: Map<string, string>, slot: string) => {
  const text = data.get(key(slot)) ?? ''
  data.set(key(slot), text.slice(0, Math.floor(text.length / 2)))
}

test('two writes: the first save is in the second key, byte for byte', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('first'))
  const first = data.get(key('1'))
  time += 1000
  saves.write('1', state('second'))
  expect(data.get(before('1'))).toBe(first as string)
  // The newest is what everything else reads, as today.
  const read = saves.read('1')
  expect(read.ok && read.value.game).toBe('second')
  expect(saves.exportSlot('1')).toBe(data.get(key('1')) as string)
  expect(saves.list().map((row) => row.slot)).toEqual(['1'])
})

test('a write over a damaged newest never moves it: the earlier save stays the last one that read', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('auto', state('one'))
  saves.write('auto', state('two'))
  const kept = data.get(before('auto'))
  damage(data, 'auto')
  saves.write('auto', state('three'))
  expect(data.get(before('auto'))).toBe(kept as string)
  // A save from a newer version is never moved either.
  data.set(key('auto'), JSON.stringify({ ...JSON.parse(kept as string), version: 999 }))
  saves.write('auto', state('four'))
  expect(data.get(before('auto'))).toBe(kept as string)
})

test('a write reads the slot once and sets at most three keys', () => {
  const { store, counts } = memory((set) => set === 2)
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('a'))
  ;[counts.gets, counts.sets] = [0, 0]
  // The new save is refused once with its picture, so today's retry without it runs: three sets in all.
  const picture = 'data:image/jpeg;base64,/9j/'
  expect(saves.write('1', state('b'), { picture }).ok).toBe(true)
  expect(counts.gets).toBe(1)
  expect(counts.sets).toBeLessThanOrEqual(3)
})

test('a device that refuses the move leaves the earlier save as it was and still writes the new one', () => {
  let refusing = false
  const { store, data } = memory(() => refusing)
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('a'))
  saves.write('1', state('b'))
  const earlier = data.get(before('1'))
  let sets = 0
  const once: KeyValue = {
    ...store,
    set: (name, value) => {
      sets += 1
      refusing = sets === 1
      store.set(name, value)
    },
  }
  expect(createSaves(once, 'my-game', clock).write('1', state('c')).ok).toBe(true)
  expect(data.get(before('1'))).toBe(earlier as string)
  const read = saves.read('1')
  expect(read.ok && read.value.game).toBe('c')
})

test('a device that refuses the new save twice gives today’s problem; the earlier save was still moved', () => {
  const { store, data } = memory((set) => set > 2)
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('a'))
  const first = data.get(key('1'))
  const written = saves.write('1', state('b'), { picture: 'data:image/jpeg;base64,/9j/' })
  if (written.ok) throw new Error('should fail')
  expect(written.problems[0]?.message).toBe("This device can't keep saves right now.")
  expect(data.get(before('1'))).toBe(first as string)
  expect(data.get(key('1'))).toBe(first as string)
})

test('a page that closes between the two sets leaves the earlier key equal to the newest, and the next write moves it again', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('2', state('a'))
  const first = data.get(key('2')) as string
  // The page closes after the move and before the new save: only the first set happened.
  data.set(before('2'), first)
  expect(data.get(before('2'))).toBe(first)
  saves.write('2', state('b'))
  expect(data.get(before('2'))).toBe(first)
  expect(saves.earlierOf('2')).toBeUndefined()
})

test('remove empties both keys', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('3', state('a'))
  saves.write('3', state('b'))
  expect(saves.remove('3').ok).toBe(true)
  expect(data.has(key('3'))).toBe(false)
  expect(data.has(before('3'))).toBe(false)
})

test('earlierOf offers the earlier save only when the newest is damaged and the earlier one reads', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('auto', state('a', 40), { played: 900 })
  const earlierAt = time
  time += 60_000
  saves.write('auto', state('b', 80), { played: 1800 })
  expect(saves.earlierOf('auto')).toBeUndefined()
  damage(data, 'auto')
  expect(saves.earlierOf('auto')).toEqual({ savedAt: earlierAt, tick: 40, played: 900 })
  // Nothing earlier, or an earlier text that does not read: nothing offered.
  saves.write('1', state('c'))
  damage(data, '1')
  expect(saves.earlierOf('1')).toBeUndefined()
  data.set(before('1'), '{"half')
  expect(saves.earlierOf('1')).toBeUndefined()
  expect(saves.earlierOf('9')).toBeUndefined()
})

test('playable is the list plus each damaged slot with an earlier save, in slot order, with no picture', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  const picture = 'data:image/jpeg;base64,/9j/'
  saves.write('auto', state('a', 10), { picture })
  const earlierAt = time
  time += 1000
  saves.write('auto', state('b', 20), { picture })
  saves.write('2', state('c', 30))
  saves.write('3', state('d', 40))
  damage(data, 'auto')
  damage(data, '3')
  expect(saves.list().map((row) => row.slot)).toEqual(['2'])
  expect(saves.playable()).toEqual([
    { slot: 'auto', savedAt: earlierAt, tick: 10, played: 10, earlier: true },
    ...saves.list(),
  ])
})

test('restoreEarlier puts the earlier save back whole, and empties the second key', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  const first = state({ stars: 2 }, 50)
  saves.write('auto', first, { episode: 'morning', carried: { stars: 1 }, played: 70 })
  const hash = hashState(first)
  const text = data.get(key('auto'))
  saves.write('auto', state({ stars: 3 }, 90), { episode: 'night' })
  damage(data, 'auto')
  expect(saves.restoreEarlier('auto')).toEqual({ ok: true, value: true })
  expect(data.get(key('auto'))).toBe(text as string)
  expect(data.has(before('auto'))).toBe(false)
  const read = saves.read('auto')
  if (!read.ok) throw new Error('read failed')
  expect(hashState(read.value)).toBe(hash)
  expect(saves.aboutOf('auto')).toEqual({ episode: 'morning', carried: { stars: 1 }, played: 70 })
  expect(saves.stateOf('auto')).toBe('reads')
})

test('restoreEarlier fails in plain words and changes nothing when there is nothing to put back', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  // Nothing earlier.
  saves.write('1', state('a'))
  damage(data, '1')
  // The newest is not damaged.
  saves.write('2', state('a'))
  saves.write('2', state('b'))
  for (const slot of ['1', '2', '3', '9']) {
    const was = new Map(data)
    const put = saves.restoreEarlier(slot)
    if (put.ok) throw new Error(`should fail for ${slot}`)
    expect(put.problems).toHaveLength(1)
    expect(put.problems[0]?.fix.length).toBeGreaterThan(0)
    expect(data).toEqual(was)
  }
})

test('restoreEarlier on a device that refuses changes nothing', () => {
  let refusing = false
  const { store, data } = memory(() => refusing)
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('a'))
  saves.write('1', state('b'))
  damage(data, '1')
  const was = new Map(data)
  refusing = true
  const put = saves.restoreEarlier('1')
  if (put.ok) throw new Error('should fail')
  expect(put.problems[0]?.message).toBe("This device can't keep saves right now.")
  expect(data).toEqual(was)
})

test('importInto moves the present save first, like a write', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('2', state('a'))
  const first = data.get(key('2'))
  expect(saves.importInto('2', saves.exportSlot('2')).ok).toBe(true)
  expect(data.get(before('2'))).toBe(first as string)
})

test('a version step that throws makes the save damaged and never throws out of a read', async () => {
  const { store, data } = memory()
  const older = createSaves(store, 'thrower', clock, 1)
  older.write('auto', state('old'))
  const text = data.get('automata:thrower:save:auto') as string
  data.set('automata:thrower:save:auto:before', text)
  const thrower = createEngine()
  thrower.versions({
    part: 'game',
    from: 1,
    step: () => {
      throw new Error('a step with a bug')
    },
  })
  const newer = createSaves(store, 'thrower', clock, 2, await hostFor(thrower))
  expect(newer.stateOf('auto')).toBe('damaged')
  expect(newer.list()).toEqual([])
  expect(newer.aboutOf('auto')).toEqual({})
  expect(newer.read('auto').ok).toBe(false)
  // Its earlier save throws the same way, so it does not read and nothing is offered.
  expect(newer.earlierOf('auto')).toBeUndefined()
  expect(newer.playable()).toEqual([])
})

test('property: the earlier save, when there is one, always reads', () => {
  forAll((dice) => {
    const { store, data } = memory(() => dice.next() < 0.05)
    const saves = createSaves(store, 'my-game', clock)
    for (let move = 0; move < 30; move += 1) {
      const slot = dice.pick(slots)
      const what = dice.int(10)
      if (what < 6) saves.write(slot, state(dice.json(), dice.int(1000)))
      else if (what < 8) damage(data, slot)
      else if (what < 9) saves.remove(slot)
      else saves.restoreEarlier(slot)
      for (const each of slots) {
        const earlier = data.get(before(each))
        if (earlier === undefined) continue
        const probe = memory()
        probe.data.set(key(each), earlier)
        expect(createSaves(probe.store, 'my-game', clock).stateOf(each)).toBe('reads')
      }
    }
  }, 200)
})

test('an earlier save is never offered or put back over a save from a newer version (core critic, I1)', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('first'))
  time += 1000
  saves.write('1', state('second'))
  data.set(key('1'), JSON.stringify({ ...JSON.parse(data.get(key('1')) as string), version: 999 }))
  const stored = new Map(data)
  expect(saves.stateOf('1')).toBe('newer')
  expect(saves.earlierOf('1')).toBeUndefined()
  expect(saves.playable().filter((row) => row.slot === '1')).toEqual([])
  const back = saves.restoreEarlier('1')
  expect(back.ok).toBe(false)
  expect(back.ok ? [] : back.problems).toHaveLength(1)
  expect(data).toEqual(stored)
})

test('a delete the store half refuses never leaves an earlier save behind an empty slot (core critic, N1)', () => {
  const { store, data } = memory()
  const saves = createSaves(store, 'my-game', clock)
  saves.write('1', state('first'))
  saves.write('1', state('second'))
  const refusing: KeyValue = {
    ...store,
    remove: (name) => {
      if (name.endsWith(':before')) throw new Error('refused')
      store.remove(name)
    },
  }
  const stored = new Map(data)
  expect(createSaves(refusing, 'my-game', clock).remove('1').ok).toBe(false)
  // Nothing went: the slot still holds its save, so no deleted save can come back later as "the one before".
  expect(data).toEqual(stored)
})
