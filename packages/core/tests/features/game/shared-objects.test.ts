import { emptyHost } from '../../../src/world/host.ts'
import { expect, test } from 'bun:test'
import {
  type Simulation,
  createSimulationHost,
  createRollbackSession,
  defineGame,
  hostOf,
  newState,
  restoreState,
  serialize,
  sharedObject,
  step,
} from '../../../src/index.ts'

const start = { players: 1, seed: 8 }

/** A game that keeps one number outside its state, as a physics world is kept. */
function counting(seed: number, add: (simulation: Simulation) => number = () => 1) {
  const calls: string[] = []
  const loads: number[] = []
  const live = { value: seed }
  const counter = sharedObject('physics', {
    create: () => live,
    save: ({ value }) => value,
    load(saved, simulation) {
      expect(simulation.entities).toBe(hostOf(simulation.state).world)
      live.value = Number(saved)
      loads.push(live.value)
      return live
    },
    stop: () => void calls.push('stop'),
  })
  const game = defineGame({
    modules: [
      {
        name: 'counter',
        build(engine) {
          engine
            .shared(counter)
            .systems({ onTick: [(simulation) => void (simulation.shared(counter).value += add(simulation))] })
        },
      },
    ],
  })
  return { game, live, calls, loads }
}

function run(seed: number) {
  const own = createSimulationHost()
  const { game, ...rest } = counting(seed)
  const state = newState(game, start, own)
  return { own, state, ...rest, advance: () => step(game, state, []) }
}

test('a save follows the state owner and a restore rebuilds only its target', () => {
  const first = run(1),
    second = run(10)
  first.advance()
  const saved = structuredClone(serialize(first.state))
  expect(saved.physics).toBe(2)
  first.advance()
  expect(first.live.value).toBe(3)
  const restored = restoreState(saved, first.own)
  expect(restored.ok).toBe(true)
  expect(first.live.value).toBe(2)
  expect(first.loads).toEqual([2])
  expect(second.loads).toEqual([])
  expect(second.calls).toEqual([])
  expect(serialize(second.state).physics).toBe(10)
  first.own.destroy()
  second.own.destroy()
})

test('emptying and destroying a host stop only its own shared objects, once', () => {
  const first = run(1),
    second = run(10)
  emptyHost(first.own)
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual([])
  second.advance()
  expect(second.live.value).toBe(11)
  first.own.destroy()
  second.own.destroy()
  second.own.destroy()
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual(['stop'])
})

function stopping(name: string, stop: () => void) {
  return sharedObject(name, { create: () => ({}), save: () => undefined, load: () => ({}), stop })
}

/** Two shared objects. The first one to stop fails. */
function failing() {
  const stopped: string[] = []
  const first = stopping('first', () => void stopped.push('first'))
  const last = stopping('last', () => {
    throw new Error('stop failed')
  })
  const own = createSimulationHost()
  newState(defineGame({ shared: [first, last] }), start, own)
  return { own, stopped }
}

test('a failed stop still releases the remaining shared objects and the host', () => {
  const { own, stopped } = failing()
  expect(() => own.destroy()).toThrow(AggregateError)
  expect(stopped).toEqual(['first'])
  expect(own.parts.size).toBe(0)
  own.destroy()
})

test('a failed stop still resets inputs, pending commands, presses and the world', () => {
  const { own } = failing()
  own.now = [{ down: ['jump'], sticks: {} }]
  own.pending.set(0, [{ name: 'use' }])
  own.presses = [{ jump: { age: 0, taken: false } }]
  const entity = own.world.spawn()
  expect(own.world.entities).toContain(entity)
  expect(() => emptyHost(own)).toThrow(AggregateError)
  expect(own.now).toEqual([])
  expect(own.pending.size).toBe(0)
  expect(own.presses).toEqual([])
  expect(own.world.entities).not.toContain(entity)
  own.destroy()
})

test('a host that moves on to a game with nothing shared saves nothing of the last game', () => {
  const { own, calls } = run(1)
  const plain = { init: () => ({}), update: (state: never) => state }
  const next = newState(plain, start, own)
  expect(calls).toEqual(['stop'])
  step(plain, next, [])
  expect(serialize(next).physics).toBeNull()
  own.destroy()
  expect(calls).toEqual(['stop'])
})

const idleInput = () => ({ down: [], sticks: {} })

test('late input restores the shared object at the corrected tick before replaying its steps', () => {
  const { game, live, loads } = counting(0, ({ input }) => (input.isDown('jump', 1) ? 10 : 1))
  const session = createRollbackSession(game, { ...start, players: 2 }, { place: 0 })
  try {
    for (let tick = 0; tick < 5; tick++) session.advance(idleInput)
    expect(live.value).toBe(5)
    session.receive({
      type: 'inputs',
      place: 1,
      from: 2,
      at: 0,
      list: [{ down: ['jump'], sticks: {} }, idleInput(), idleInput()],
    })
    session.advance(idleInput)
    expect(session.rollbacks).toBe(1)
    expect(loads).toEqual([2])
    expect(serialize(session.state).physics).toBe(session.state.tick + 9)
  } finally {
    session.context.destroy()
  }
})
