import { expect, test } from 'bun:test'
import { type KeyValue, type State, addVersionStep, createSaves, trait } from '../../../src/index.ts'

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

test('what a save carried is moved forward to the running version, once', () => {
  const store = memory()
  createSaves(store, 'version-test', clock).write('1', state({ gold: 1 }), { episode: 'two', carried: { stars: 3 } })
  const newer = createSaves(store, 'version-test', clock, 2)
  expect(newer.aboutOf('1')).toEqual({ episode: 'two', carried: { stars: 3, from: 'version 1' }, played: 3 })
  // Brought in at version 2, the save is kept at version 2, so reading it again moves nothing twice.
  expect(newer.importInto('2', newer.exportSlot('1')).ok).toBe(true)
  expect(newer.aboutOf('2').carried).toEqual({ stars: 3, from: 'version 1' })
  const read = newer.read('2')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ coins: 1 })
})

test('a save from a newer version is left out of the list, like a damaged one', () => {
  const store = memory()
  createSaves(store, 'version-test', clock, 99).write('1', state({}))
  const older = createSaves(store, 'version-test', clock, 2)
  expect(older.list()).toEqual([])
  expect(older.importInto('2', older.exportSlot('1')).ok).toBe(false)
})

// Version 2 of another made-up game keeps its coins as things in the world, where version 1 listed them in the store.
const coin = trait('coin', { x: 0 })
const order: string[] = []
addVersionStep('world-test', 'world', 1, ({ game, entities }) => {
  order.push('world 1')
  const { coins = [], ...rest } = game as { coins?: number[] }
  return { game: rest, entities: [...entities, ...coins.map((x) => ({ coin: { x } }))] }
})
const oldSave = (game: unknown, entities?: unknown[]) => ({
  format: 1,
  id: 'world-test-1',
  game: 'world-test',
  savedAt: 1,
  tick: 3,
  state: { ...state(game), ...(entities === undefined ? {} : { entities }) },
})

test('a world step moves a list from the store into the world, and the store no longer has it', () => {
  const store = memory()
  store.set('automata:world-test:save:1', JSON.stringify(oldSave({ coins: [4, 9], name: 'Ann' }, [{ coin: { x: 1 } }])))
  const read = createSaves(store, 'world-test', clock, 2).read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(read.value.game).toEqual({ name: 'Ann' })
  expect(read.value.world.query(coin).map((one) => one.get(coin)?.x)).toEqual([1, 4, 9])
})

test('a save with no entities gives the world step an empty list', () => {
  const seen: unknown[] = []
  addVersionStep('world-empty', 'world', 1, (saved) => {
    seen.push(saved.entities)
    return saved
  })
  const store = memory()
  store.set('automata:world-empty:save:1', JSON.stringify({ ...oldSave({}), game: 'world-empty' }))
  expect(createSaves(store, 'world-empty', clock, 2).read('1').ok).toBe(true)
  expect(seen).toEqual([[]])
})

test('over two versions the steps run game 1, world 1, game 2, world 2', () => {
  const ran: string[] = []
  for (const from of [1, 2]) {
    addVersionStep('world-order', 'game', from, (old) => (ran.push(`game ${from}`), old))
    addVersionStep('world-order', 'world', from, (saved) => (ran.push(`world ${from}`), saved))
  }
  const store = memory()
  store.set('automata:world-order:save:1', JSON.stringify({ ...oldSave({}), game: 'world-order' }))
  expect(createSaves(store, 'world-order', clock, 3).read('1').ok).toBe(true)
  expect(ran).toEqual(['game 1', 'world 1', 'game 2', 'world 2'])
})

test('a save at the running version runs no step and keeps its file as it was', () => {
  const store = memory()
  const file = { ...oldSave({ coins: [4] }), version: 2 }
  store.set('automata:world-test:save:1', JSON.stringify(file))
  order.length = 0
  const saves = createSaves(store, 'world-test', clock, 2)
  const read = saves.read('1')
  if (!read.ok) throw new Error(read.problems[0]?.message)
  expect(order).toEqual([])
  expect(read.value.game).toEqual({ coins: [4] })
  expect(saves.importInto('2', JSON.stringify(file)).ok).toBe(true)
  expect(JSON.parse(store.data.get('automata:world-test:save:2') ?? '{}').state).toEqual(file.state)
})

test('New Game+ moves kept items forward once and lists the cycle without the items', () => {
  const store = memory()
  addVersionStep('cycles', 'plus', 1, (old) => Number(old) + 1)
  createSaves(store, 'cycles', clock).write('auto', state({}), { plus: { cycle: 2, kept: 3 }, finished: true })
  const saves = createSaves(store, 'cycles', clock, 2)
  expect(saves.list()[0]).toMatchObject({ plus: 2, finished: true })
  expect(saves.playable()).toEqual(saves.list())
  expect(saves.importInto('1', saves.exportSlot('auto')).ok).toBe(true)
  expect(saves.aboutOf('1')).toEqual({ plus: { cycle: 2, kept: 4 }, finished: true, played: 3 })
})

test('a New Game+ with nothing kept stays readable and skips kept-item migrations', () => {
  const store = memory()
  const plus = { cycle: 1, kept: undefined }
  const saves = createSaves(store, 'empty-cycle', clock)
  expect(saves.write('auto', state({}), { plus }).ok).toBe(true)
  addVersionStep('empty-cycle', 'plus', 1, () => 'unexpected')
  for (const reader of [saves, createSaves(store, 'empty-cycle', clock, 2)]) {
    expect(reader.stateOf('auto')).toBe('reads')
    expect(reader.list()[0]).toMatchObject({ slot: 'auto', plus: 1 })
    expect(reader.playable()).toEqual(reader.list())
    expect(reader.aboutOf('auto').plus).toStrictEqual(plus)
    expect(reader.read('auto').ok).toBe(true)
  }
})
