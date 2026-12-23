import { createSimulationHost, hostOf } from '../../../src/index.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  createSaves,
  drawFrame,
  hashState,
  isDown,
  newState,
  orderProblemDetails,
  orderProblems,
  over,
  playing,
  position2D,
  random,
  recordPlay,
  replayPlay,
  set,
  step,
  timeSystems,
  trait,
  win,
} from '../../../src/index.ts'

const none: Inputs = [{ down: [], sticks: {} }]
const right: Inputs = [{ down: ['right'], sticks: {} }]
const memory = () => {
  const data = new Map<string, string>()
  return {
    get: (key: string) => data.get(key) ?? null,
    set: (key: string, value: string) => void data.set(key, value),
    remove: (key: string) => void data.delete(key),
  }
}

const speed = trait('speed', { by: 1 })

type Steps = { log: string[]; total: number }

// Three sets whose order matters: each multiplies or adds, so running them in another order gives another total.
const add = set<Steps>('add', [(state) => state.store.setKey('total', state.game.total + 3)])
const double = set<Steps>('double', [(state) => state.store.setKey('total', state.game.total * 2)], { after: 'add' })
const square = set<Steps>(
  'square',
  [(state) => state.store.setKey('total', (state.game.total * state.game.total) % 10007)],
  {
    after: 'double',
  },
)
const chained = (update: Game<Steps>['systems']): Game<Steps> => ({
  init: () => ({ log: [], total: 1 }),
  update: (state) => state,
  systems: update ?? {},
})

const playOf = (game: Game<Steps>): string => {
  const rec = recordPlay(game, { players: 1, seed: 3 })
  for (let tick = 0; tick < 40; tick += 1) rec.push(none)
  return rec.finish().end.hash
}

test('C14: three sets chained by after give the same replay hash on two runs and in any listed order', () => {
  const listed = chained({ update: [add, double, square] })
  const shuffled = chained({ update: [square, add, double] })
  const reversed = chained({ update: [square, double, add] })
  const hash = playOf(listed)
  expect(playOf(listed)).toBe(hash)
  expect(playOf(shuffled)).toBe(hash)
  expect(playOf(reversed)).toBe(hash)
  const rec = recordPlay(shuffled, { players: 1, seed: 3 })
  for (let tick = 0; tick < 40; tick += 1) rec.push(none)
  expect(replayPlay(listed, JSON.parse(JSON.stringify(rec.finish()))).same).toBe(true)
})

const plain = (name: string, does: (state: State<Steps>) => void) => set<Steps>(name, [does])

test('C14: sets with no order between them run in the order listed, so moving them may change the hash', () => {
  const three = plain('three', (state) => state.store.setKey('total', state.game.total + 3))
  const twice = plain('twice', (state) => state.store.setKey('total', state.game.total * 2))
  const one = chained({ update: [three, twice] })
  const other = chained({ update: [twice, three] })
  const first = newState(one, { players: 1, seed: 1 })
  expect(step(one, first, none).game.total).toBe(8)
  const second = newState(other, { players: 1, seed: 1 })
  expect(step(other, second, none).game.total).toBe(5)
})

test('C14: a before or after loop is refused, naming both sets', () => {
  const ping = set<Steps>('ping', [], { before: 'pong' })
  const pong = set<Steps>('pong', [], { before: 'ping' })
  expect(orderProblems('update', [ping, pong] as never)).toEqual([
    'The sets "ping" and "pong" in the "update" group each wait for the other, so neither can run first. Take out one "before" or "after".',
  ])
  const game = chained({ update: [ping, pong] })
  expect(() => step(game, newState(game, { players: 1, seed: 1 }), none)).toThrow(/"ping" and "pong"/)
})

test('a set that waits on itself is named once, as waiting on itself', () => {
  const alone = set<Steps>('spin', [], { after: 'spin' })
  expect(orderProblems('update', [alone] as never)).toEqual([
    'The set "spin" in the "update" group waits for itself, so it can never run. Take out its "before" or "after" that names "spin".',
  ])
})

test('a ring of three sets names all three, in the order they are listed', () => {
  const first = set<Steps>('first', [], { after: 'third' })
  const second = set<Steps>('second', [], { after: 'first' })
  const third = set<Steps>('third', [], { after: 'second' })
  const free = set<Steps>('free', [])
  expect(orderProblems('late', [free, second, third, first] as never)).toEqual([
    'The sets "second", "third" and "first" in the "late" group each wait for another, so none of them can run first. Take out one "before" or "after".',
  ])
})

test('a set that names a set the group does not have is refused in one sentence', () => {
  const lost = set<Steps>('move', [], { after: 'read keys' })
  expect(orderProblems('input', [lost] as never)).toEqual([
    'The set "move" in the "input" group runs before or after "read keys", but there is no set called "read keys" in that group.',
  ])
})

test('each problem says its kind, the set to look at first, which one of that name, and the missing set', () => {
  const move = set<Steps>('move', [], { after: 'jump' })
  const again = set<Steps>('move', [])
  expect(orderProblemDetails('update', [move, again] as never)).toEqual([
    {
      kind: 'missing',
      set: 'move',
      nth: 1,
      other: 'jump',
      whatIsWrong:
        'The set "move" in the "update" group runs before or after "jump", but there is no set called "jump" in that group.',
      message:
        'The set "move" in the "update" group runs before or after "jump", but there is no set called "jump" in that group.',
    },
    {
      kind: 'same-name',
      set: 'move',
      nth: 2,
      whatIsWrong: 'Two sets in the "update" group are called "move".',
      fix: 'Give one of them another name.',
      message: 'Two sets in the "update" group are called "move". Give one of them another name.',
    },
  ])
  const ping = set<Steps>('ping', [], { before: 'pong' })
  const pong = set<Steps>('pong', [], { before: 'ping' })
  expect(orderProblemDetails('late', [ping, pong] as never)).toEqual([
    {
      kind: 'loop',
      set: 'ping',
      nth: 1,
      whatIsWrong: 'The sets "ping" and "pong" in the "late" group each wait for the other, so neither can run first.',
      fix: 'Take out one "before" or "after".',
      message: orderProblems('late', [ping, pong] as never)[0] ?? '',
    },
  ])
})

test('a tool can say what is wrong and its own fix apart, so the fix is said once', () => {
  const alone = set<Steps>('spin', [], { after: 'spin' })
  const [found] = orderProblemDetails('update', [alone] as never)
  expect(found?.whatIsWrong).toBe('The set "spin" in the "update" group waits for itself, so it can never run.')
  expect(found?.fix).toBe('Take out its "before" or "after" that names "spin".')
  expect(found?.message).toBe(`${found?.whatIsWrong} ${found?.fix}`)
})

test('the groups run in order each tick: input, update, the game’s update, late; before and after hold', () => {
  const note =
    (word: string) =>
    (state: State<Steps>): void =>
      state.store.setKey('log', [...state.game.log, word])
  const game: Game<Steps> = {
    init: () => ({ log: [], total: 0 }),
    update(state) {
      note('update()')(state)
      return state
    },
    systems: {
      late: [set('late', [note('late')])],
      update: [set('second', [note('second')], { after: 'first' }), set('first', [note('first')])],
      input: [set('input', [note('input a'), note('input b')])],
      draw: [set('draw', [note('draw')])],
    },
  }
  const state = step(game, newState(game, { players: 1, seed: 1 }), none)
  expect(state.game.log).toEqual(['input a', 'input b', 'first', 'second', 'update()', 'late'])
  drawFrame(game, state)
  expect(state.game.log.at(-1)).toBe('draw')
})

type Count = { starts: number; ticks: number; boss: boolean; bossTicks: number }
const things = (state: State<Count>): number => state.world.query(position2D).length
const counting: Game<Count> = {
  traits: [speed, position2D],
  init: () => ({ starts: 0, ticks: 0, boss: false, bossTicks: 0 }),
  update(state, _inputs, simulation) {
    if (isDown(simulation, 'right')) state.store.setKey('boss', !state.game.boss)
    return state
  },
  systems: {
    start: [
      set('spawn', [
        (state, _inputs, simulation) => {
          state.store.setKey('starts', state.game.starts + 1)
          for (let count = 0; count < 5; count += 1)
            state.world.spawn(position2D({ x: Math.floor(random(simulation) * 100), y: count }), speed({ by: count }))
        },
      ]),
    ],
    update: [
      set('move', [
        (state) => state.world.query(position2D, speed).updateEach(([at, moving]) => void (at.x += moving.by)),
      ]),
      set('count', [(state) => state.store.setKey('ticks', state.game.ticks + 1)], { when: playing }),
      set('boss', [(state) => state.store.setKey('bossTicks', state.game.bossTicks + 1)], {
        when: (state) => state.game.boss,
      }),
    ],
    late: [set('end', [(state, _inputs, simulation) => state.game.ticks >= 10 && win(simulation)])],
  },
}

test('C15: the start group runs once, inside newState after init, for a new game and a replay', () => {
  const state = newState(counting, { players: 1, seed: 5 })
  expect(state.game.starts).toBe(1)
  expect(things(state)).toBe(5)
  const next = step(counting, state, none)
  expect(next.game.starts).toBe(1)
  const rec = recordPlay(counting, { players: 1, seed: 5 })
  for (let tick = 0; tick < 4; tick += 1) rec.push(none)
  const replayed = replayPlay(counting, JSON.parse(JSON.stringify(rec.finish())))
  expect(replayed.same).toBe(true)
  expect(replayed.state.game.starts).toBe(1)
  expect(things(replayed.state)).toBe(5)
})

test('C15: a load does not run the start group; the loaded game keeps the saved entity count and hash', () => {
  let state = newState(counting, { players: 1, seed: 5 })
  for (let tick = 0; tick < 3; tick += 1) state = step(counting, state, none)
  state.world.spawn(position2D({ x: 1, y: 1 }))
  const hash = hashState(state)
  const saves = createSaves(memory(), 'counting', () => 1)
  saves.write('1', state)
  newState(counting, { players: 1, seed: 9 })
  const back = saves.read('1', hostOf(state))
  if (!back.ok) throw new Error('the save did not read')
  const loaded = back.value as State<Count>
  expect(loaded.game.starts).toBe(1)
  expect(things(loaded)).toBe(6)
  expect(hashState(loaded)).toBe(hash)
})

test('C15: a set with when playing stops on the tick the game gets an outcome', () => {
  let state = newState(counting, { players: 1, seed: 5 })
  for (let tick = 0; tick < 20; tick += 1) state = step(counting, state, none)
  expect(state.outcome).toBe('win')
  expect(state.game.ticks).toBe(10)
  expect(state.tick).toBe(10)
  // A late set that ends the game: an update set with `when: playing` does not run after it on the same tick.
  const quick: Game<Count> = {
    ...counting,
    systems: {
      update: [
        set('end now', [(_now, _inputs, simulation) => win(simulation)]),
        set('count', [(now) => now.store.setKey('ticks', 1)], { when: playing }),
      ],
    },
  }
  const ended = step(quick, newState(quick, { players: 1, seed: 1 }), none)
  expect(ended.outcome).toBe('win')
  expect(ended.game.ticks).toBe(0)
})

test('C15: a game’s own condition over its store turns a set on and off', () => {
  let state = newState(counting, { players: 1, seed: 5 })
  state = step(counting, state, none)
  expect(state.game.bossTicks).toBe(0)
  state = step(counting, state, right)
  expect(state.game.boss).toBe(true)
  state = step(counting, state, none)
  state = step(counting, state, none)
  expect(state.game.bossTicks).toBe(2)
  // The tick that turns it off still counts: the update group runs before the game's update flips it.
  state = step(counting, state, right)
  expect(state.game.boss).toBe(false)
  state = step(counting, state, none)
  state = step(counting, state, none)
  expect(state.game.bossTicks).toBe(3)
})

test('over runs a draw set once the game is won; the draw group is not in the hash', () => {
  const drawn: string[] = []
  const game: Game<Count> = {
    ...counting,
    systems: { ...counting.systems, draw: [set('banner', [() => drawn.push('banner')], { when: over })] },
  }
  let state = newState(game, { players: 1, seed: 5 })
  drawFrame(game, state)
  expect(drawn).toEqual([])
  for (let tick = 0; tick < 12; tick += 1) state = step(game, state, none)
  const hash = hashState(state)
  drawFrame(game, state)
  expect(drawn).toEqual(['banner'])
  expect(hashState(state)).toBe(hash)
})

test('a game with systems on another seed of the same play gives the same hash every time', () => {
  const hashes = Array.from({ length: 3 }, () => {
    const rec = recordPlay(counting, { players: 1, seed: 42 })
    for (let tick = 0; tick < 15; tick += 1) rec.push(tick % 4 === 0 ? right : none)
    return rec.finish().end.hash
  })
  expect(new Set(hashes).size).toBe(1)
})

test('with a clock, each group and each set is timed for ?debug; without one nothing is', () => {
  let now = 0
  using own = createSimulationHost()
  const times = timeSystems(() => (now += 1), own)
  const state = newState(counting, { players: 1, seed: 5 }, own)
  step(counting, state, none)
  expect([...times().groups.keys()].toSorted()).toEqual(['late', 'start', 'update'])
  expect([...times().sets.keys()].toSorted()).toEqual([
    'late/end',
    'start/spawn',
    'update/boss',
    'update/count',
    'update/move',
  ])
  expect(times().sets.get('update/boss')).toBe(0)
  expect(times().sets.get('update/move')).toBe(1)
})
