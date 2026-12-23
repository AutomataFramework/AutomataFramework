import { expect, test } from 'bun:test'
import {
  type KeyValue,
  type State,
  createEngine,
  createSimulationHost,
  type Engine,
  type SavedWorld,
  createSaves,
  trait,
} from '../../../src/index.ts'

async function hostFor(engine: Engine) {
  const host = createSimulationHost()
  host.plan = (await engine.build()).plan
  return host
}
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
function migration() {
  const engine = createEngine()
  engine.versions({
    part: 'game',
    from: 1,
    step: (old) => {
      const { gold, ...rest } = old as { gold: number }
      return { ...rest, coins: gold }
    },
  })
  engine.versions({ part: 'carry', from: 1, step: (old) => ({ ...(old as object), from: 'version 1' }) })
  return engine
}

test('a newer game reads an older save after its steps, and a version with no step changes nothing', async () => {
  const store = memory()
  createSaves(store, 'version-test', clock).write('1', state({ gold: 5, name: 'Ann' }))
  using own = await hostFor(migration())
  for (const version of [2, 3]) {
    const read = createSaves(store, 'version-test', clock, version, own).read('1')
    if (!read.ok) throw new Error(read.problems[0]?.message)
    expect(read.value.game).toEqual({ name: 'Ann', coins: 5 })
  }
})

test('a save from a newer version of the game is refused in plain words', async () => {
  const store = memory()
  createSaves(store, 'version-test', clock, 3, await hostFor(migration())).write('1', state({ coins: 1 }))
  const read = createSaves(store, 'version-test', clock, 2, await hostFor(migration())).read('1')
  if (read.ok) throw new Error('should fail')
  expect(read.problems[0]?.message).toBe('This save is from a newer version of the game.')
  expect(read.problems[0]?.fix).toBe('Update the game, then try again.')
})

test('a save made before saves had a version reads as version 1', async () => {
  const store = memory()
  const old = { format: 1, id: 'version-test-1', game: 'version-test', savedAt: 1, tick: 3, state: state({ gold: 2 }) }
  store.set('automata:version-test:save:1', JSON.stringify(old))
  const read = createSaves(store, 'version-test', clock, 2, await hostFor(migration())).read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ coins: 2 })
})

test('a save remembers its episode and what it started with, and one with none has none', () => {
  const saves = createSaves(memory(), 'version-test', clock)
  saves.write('1', state({}), { episode: 'two', carried: { stars: 3 } })
  saves.write('2', state({}))
  // Step 5, criterion 4: aboutOf also hands on the play time, which a save with none reads as its tick (3).
  expect(saves.aboutOf('1')).toEqual({ episode: 'two', carried: { stars: 3 }, played: 3 })
  expect(saves.aboutOf('2')).toEqual({ played: 3 })
  expect(saves.aboutOf('3')).toEqual({})
})

test("two slots keep their own carry: one playthrough never takes another one's", () => {
  const saves = createSaves(memory(), 'version-test', clock)
  saves.write('1', state({}), { episode: 'two', carried: { stars: 1 } })
  saves.write('2', state({}), { episode: 'two', carried: { stars: 9 } })
  expect(saves.aboutOf('1').carried).toEqual({ stars: 1 })
  expect(saves.aboutOf('2').carried).toEqual({ stars: 9 })
})

test('what a save carried is moved forward to the running version, once', async () => {
  const store = memory()
  createSaves(store, 'version-test', clock).write('1', state({ gold: 1 }), { episode: 'two', carried: { stars: 3 } })
  const newer = createSaves(store, 'version-test', clock, 2, await hostFor(migration()))
  expect(newer.aboutOf('1')).toEqual({ episode: 'two', carried: { stars: 3, from: 'version 1' }, played: 3 })
  // Brought in at version 2, the save is kept at version 2, so reading it again moves nothing twice.
  expect(newer.importInto('2', newer.exportSlot('1')).ok).toBe(true)
  expect(newer.aboutOf('2').carried).toEqual({ stars: 3, from: 'version 1' })
  const read = newer.read('2')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ coins: 1 })
})

test('a save from a newer version is left out of the list, like a damaged one', async () => {
  const store = memory()
  createSaves(store, 'version-test', clock, 99, await hostFor(migration())).write('1', state({}))
  const older = createSaves(store, 'version-test', clock, 2, await hostFor(migration()))
  expect(older.list()).toEqual([])
  expect(older.importInto('2', older.exportSlot('1')).ok).toBe(false)
})

// Version 2 of another made-up game keeps its coins as things in the world, where version 1 listed them in the store.
const coin = trait('coin', { x: 0 })
const order: string[] = []
function worldMigration() {
  const engine = createEngine().traits(coin)
  engine.versions({
    part: 'world',
    from: 1,
    step: (value) => {
      const { game, entities } = value as SavedWorld
      order.push('world 1')
      const { coins = [], ...rest } = game as { coins?: number[] }
      return { game: rest, entities: [...entities, ...coins.map((x) => ({ coin: { x } }))] }
    },
  })
  return engine
}
const oldSave = (game: unknown, entities?: unknown[]) => ({
  format: 1,
  id: 'world-test-1',
  game: 'world-test',
  savedAt: 1,
  tick: 3,
  state: { ...state(game), ...(entities === undefined ? {} : { entities }) },
})

test('a world step moves a list from the store into the world, and the store no longer has it', async () => {
  const store = memory()
  store.set('automata:world-test:save:1', JSON.stringify(oldSave({ coins: [4, 9], name: 'Ann' }, [{ coin: { x: 1 } }])))
  const read = createSaves(store, 'world-test', clock, 2, await hostFor(worldMigration())).read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ name: 'Ann' })
  expect(read.value.world.query(coin).map((one) => one.get(coin)?.x)).toEqual([1, 4, 9])
})

test('a save with no entities gives the world step an empty list', async () => {
  const seen: unknown[] = []
  const empty = createEngine()
  empty.versions({
    part: 'world',
    from: 1,
    step: (value) => {
      const saved = value as SavedWorld
      seen.push(saved.entities)
      return saved
    },
  })
  const store = memory()
  store.set('automata:world-empty:save:1', JSON.stringify({ ...oldSave({}), game: 'world-empty' }))
  expect(createSaves(store, 'world-empty', clock, 2, await hostFor(empty)).read('1').ok).toBe(true)
  expect(seen).toEqual([[]])
})

test('over two versions the steps run game 1, world 1, game 2, world 2', async () => {
  const ran: string[] = []
  const orderedSteps = createEngine()
  for (const from of [1, 2]) {
    orderedSteps.versions({ part: 'game', from: from, step: (old) => (ran.push(`game ${from}`), old) })
    orderedSteps.versions({
      part: 'world',
      from: from,
      step: (value) => {
        const saved = value as SavedWorld
        return (ran.push(`world ${from}`), saved)
      },
    })
  }
  const store = memory()
  store.set('automata:world-order:save:1', JSON.stringify({ ...oldSave({}), game: 'world-order' }))
  expect(createSaves(store, 'world-order', clock, 3, await hostFor(orderedSteps)).read('1').ok).toBe(true)
  expect(ran).toEqual(['game 1', 'world 1', 'game 2', 'world 2'])
})

test('a save at the running version runs no step and keeps its file as it was', async () => {
  const store = memory()
  const file = { ...oldSave({ coins: [4] }), version: 2 }
  store.set('automata:world-test:save:1', JSON.stringify(file))
  order.length = 0
  const saves = createSaves(store, 'world-test', clock, 2, await hostFor(worldMigration()))
  const read = saves.read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(order).toEqual([])
  expect(read.value.game).toEqual({ coins: [4] })
  expect(saves.importInto('2', JSON.stringify(file)).ok).toBe(true)
  expect(JSON.parse(store.data.get('automata:world-test:save:2') ?? '{}').state).toEqual(file.state)
})

test('New Game+ moves kept items forward once and lists the cycle without the items', async () => {
  const store = memory()
  const cycles = createEngine()
  cycles.versions({ part: 'plus', from: 1, step: (old) => Number(old) + 1 })
  createSaves(store, 'cycles', clock).write('auto', state({}), { plus: { cycle: 2, kept: 3 }, finished: true })
  const saves = createSaves(store, 'cycles', clock, 2, await hostFor(cycles))
  expect(saves.list()[0]).toMatchObject({ plus: 2, finished: true })
  expect(saves.playable()).toEqual(saves.list())
  expect(saves.importInto('1', saves.exportSlot('auto')).ok).toBe(true)
  expect(saves.aboutOf('1')).toEqual({ plus: { cycle: 2, kept: 4 }, finished: true, played: 3 })
})

test('a New Game+ with nothing kept stays readable and skips kept-item migrations', async () => {
  const store = memory()
  const plus = { cycle: 1, kept: undefined }
  const saves = createSaves(store, 'empty-cycle', clock)
  expect(saves.write('auto', state({}), { plus }).ok).toBe(true)
  const emptyCycle = createEngine()
  emptyCycle.versions({ part: 'plus', from: 1, step: () => 'unexpected' })
  for (const reader of [saves, createSaves(store, 'empty-cycle', clock, 2, await hostFor(emptyCycle))]) {
    expect(reader.stateOf('auto')).toBe('reads')
    expect(reader.list()[0]).toMatchObject({ slot: 'auto', plus: 1 })
    expect(reader.playable()).toEqual(reader.list())
    expect(reader.aboutOf('auto').plus).toStrictEqual(plus)
    expect(reader.read('auto').ok).toBe(true)
  }
})
