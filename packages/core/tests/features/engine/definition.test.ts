import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  createContext,
  createSimulation,
  defineGame,
  engineFor,
  event,
  gameFromPlan,
  kind,
  newState,
  observe,
  provide,
  recordChanges,
  recordPlay,
  release,
  replayPlay,
  restoreState,
  serialize,
  shared,
  sharedObject,
  step,
  trait,
} from '../../../src/index.ts'

const start = { players: 1, seed: 3 }

test('a definition builds a reusable plan and restores named things and started values together', async () => {
  const yardKey = shared('yard', { player: { x: 0 } })
  const coin = trait('definitionCoin', { value: 1 }, {})
  const level = kind({ name: 'level', path: 'level.json', format: 1, schema: z.object({ x: z.number() }) })
  const move = event<number>('move')
  const seen: number[] = []
  const game = defineGame({
    id: 'yard-game',
    version: 5,
    shared: [yardKey],
    traits: [coin],
    kinds: [level],
    versions: [{ part: 'game', from: 1, step: () => 42 }],
    modules: [
      {
        name: 'marker',
        build(engine) {
          engine.observers(
            observe(move, (simulation, amount) => {
              simulation.shared(yardKey).player.x += amount
            }),
          )
        },
      },
    ],
    start(options, simulation) {
      simulation.spawn(coin)
      return { score: options.seed, bag: { count: 0 } }
    },
    systems: { onStart: [(simulation) => seen.push(simulation.game.score)] },
    update({ yard, bag }, simulation) {
      bag.count++
      simulation.trigger(move, 2)
      simulation.game.score += yard.player.x
    },
  })
  const { plan, content } = await engineFor(game).build({
    content: null,
    read: async () => {
      throw Error('The shell loads its own manifest after collecting kinds')
    },
  })
  expect([plan.id, plan.version, plan.moduleNames]).toEqual(['yard-game', 5, ['marker']])
  expect(plan.kinds.get('level')).toBe(level)
  expect(plan.versions[0]!.step(0)).toBe(42)
  using first = createSimulation(plan, content, start)
  using second = createSimulation(plan, content, start)
  expect(seen).toEqual([3, 3])
  step(first, [])
  const saved = structuredClone(serialize(first))
  expect(saved.game).toEqual({ score: 5, bag: { count: 1 }, yard: { player: { x: 2 } } })
  expect(saved.shared).toBeUndefined()
  expect(second.shared(yardKey).player.x).toBe(0)
  step(first, [])
  expect(restoreState(saved, first).ok).toBe(true)
  step(first, [])
  expect(first.shared(yardKey).player.x).toBe(4)
  expect(first.state.game).toMatchObject({ score: 9, bag: { count: 2 } })
  expect(first.query(coin)).toHaveLength(1)
})

test('the change log keeps each tick and nested path even when commands run before systems', async () => {
  const game = defineGame({
    shared: [shared('yard', { players: [{ x: 0 }] })],
    start: () => ({ score: 0 }),
    command(simulation) {
      simulation.game.score++
    },
    update({ yard }) {
      yard.players[0]!.x++
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, start)
  const changes = recordChanges(simulation)
  step(simulation, [{ down: [], sticks: {}, commands: [{ name: 'point' }] }])
  step(simulation, [])
  step(simulation, [])
  expect(changes().map(({ key, tick, before, after }) => [key, tick, before, after])).toEqual([
    ['yard.players[0].x', 2, 2, 3],
    ['yard.players[0].x', 1, 1, 2],
    ['score', 0, 0, 1],
    ['yard.players[0].x', 0, 0, 1],
  ])
})

test('the shell and recording ports save shared objects through their serializers and replay the same commands', async () => {
  const counterKey = sharedObject('counter', {
    create: () => ({ value: 1 }),
    save: (value) => value.value,
    load: (saved) => ({ value: Number(saved) }),
  })
  const definition = defineGame({
    shared: [counterKey],
    command(simulation) {
      simulation.game.counter.value += 2
    },
    update({ counter }) {
      counter.value++
    },
  })
  const { plan, content } = await engineFor(definition).build()
  using simulation = createSimulation(plan, content, start)
  const log = recordChanges(simulation)
  step(simulation, [])
  expect(log()).toEqual([{ tick: 0, key: 'counter', before: 1, after: 2, count: 1 }])
  const game = gameFromPlan(definition, plan)
  const own = createContext()
  try {
    provide(own, () => {
      const state = newState(game, start)
      const saved = serialize(state)
      expect<unknown>(saved.game).toEqual({ counter: 1 })
      const back = restoreState(saved)
      if (!back.ok) throw Error(back.missing)
      step(game, back.state, [])
      expect(back.state.game.counter.value).toBe(2)
      const play = recordPlay(game, start)
      play.push([{ down: [], sticks: {}, commands: [{ name: 'add' }] }])
      const replay = replayPlay(game, play.finish())
      expect(replay.same).toBe(true)
      expect(replay.state.game.counter.value).toBe(4)
    })
  } finally {
    release(own)
  }
})
