import { restartSimulation } from '../../../src/world/host.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  hostOf,
  createSimulationHost,
  createRollbackSession,
  isDown,
  newState,
  registerPart,
  restoreState,
  serialize,
  set,
  step,
} from '../../../src/index.ts'

const start = { players: 1, seed: 8 }

test('parts run in registration order on the returned state before late systems and the tick increment', () => {
  const own = createSimulationHost()
  const calls: string[] = []
  const game: Game<{ value: number }> = {
    init: () => ({ value: 1 }),
    update(state) {
      calls.push('update')
      return { ...state, game: { value: 2 } }
    },
    systems: {
      late: [
        set('read', [
          (state) => {
            calls.push('late ' + state.game.value)
          },
        ]),
      ],
    },
  }
  const state = newState(game, start, own)
  const first = {
    step() {
      calls.push('first')
    },
  }
  registerPart(own, first)
  registerPart(own, first)
  registerPart<{ value: number }>(own, {
    step(next) {
      calls.push('second ' + next.tick)
      next.store.setKey('value', next.game.value + 1)
    },
  })
  const next = step(game, state, [])
  expect(next.tick).toBe(1)
  next.outcome = 'win'
  step(game, next, [])
  expect(calls).toEqual(['update', 'first', 'second 0', 'late 3'])
  own.destroy()
})

function run(seed: number) {
  const own = createSimulationHost()
  const calls: string[] = []
  let value = seed
  const game: Game<{}> = {
    init(_start, _world, host) {
      registerPart(host, {
        step() {
          value++
        },
        save(state) {
          expect(hostOf(state)).toBe(own)
          state.physics = value
        },
        load(state) {
          expect(state.world).toBe(own.world)
          value = Number(state.physics)
          calls.push('load')
        },
        stop() {
          expect(host).toBe(own)
          calls.push('stop')
        },
      })
      return {}
    },
    update: (state) => state,
  }
  const state = newState(game, start, own)
  return { own, state, calls, advance: () => step(game, state, []), value: () => value }
}

test('save follows the state owner even under a different context and restore rebuilds only its target', () => {
  const first = run(1),
    second = run(10)
  first.advance()
  const saved = structuredClone(serialize(first.state))
  expect(saved.physics).toBe(2)
  first.advance()
  const restored = restoreState(saved, first.own)
  expect(restored.ok).toBe(true)
  expect(first.value()).toBe(2)
  expect(first.calls).toEqual(['load'])
  expect(second.calls).toEqual([])
  expect(serialize(second.state).physics).toBe(10)
  first.own.destroy()
  second.own.destroy()
})

test('reset and release stop only the target once and discard all its hooks', () => {
  const first = run(1),
    second = run(10)
  restartSimulation(first.own)
  first.advance()
  expect(first.value()).toBe(1)
  expect(serialize(first.state).physics).toBeNull()
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual([])
  second.advance()
  expect(second.value()).toBe(11)
  first.own.destroy()
  second.own.destroy()
  second.own.destroy()
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual(['stop'])
})

test('a failed stop still releases the remaining parts and context resources', () => {
  const own = createSimulationHost()
  const stopped: string[] = []
  registerPart(own, {
    stop() {
      throw new Error('stop failed')
    },
  })
  registerPart(own, {
    stop() {
      stopped.push('second')
    },
  })
  expect(() => own.destroy()).toThrow(AggregateError)
  expect(stopped).toEqual(['second'])
  expect(own.parts.size).toBe(0)
  own.destroy()
})

test('a failed stop still resets inputs, pending commands, presses and the world', () => {
  const own = createSimulationHost()
  own.now = [{ down: ['jump'], sticks: {} }]
  own.pending.set(0, [{ name: 'use' }])
  own.presses = [{ jump: { age: 0, taken: false } }]
  const entity = own.world.spawn()
  expect(own.world.entities).toContain(entity)
  registerPart(own, {
    stop() {
      throw new Error('stop failed')
    },
  })
  expect(() => restartSimulation(own)).toThrow(AggregateError)
  expect(own.now).toEqual([])
  expect(own.pending.size).toBe(0)
  expect(own.presses).toEqual([])
  expect(own.world.entities).not.toContain(entity)
  own.destroy()
})

const idleInput = () => ({ down: [], sticks: {} })

test('late input restores the part at the corrected tick before replaying its steps', () => {
  let value = 0
  const loads: number[] = []
  const game: Game<{}> = {
    init(_start, _world, host) {
      registerPart(host, {
        step(_state, simulation) {
          value += isDown(simulation, 'jump', 1) ? 10 : 1
        },
        save(state) {
          state.physics = value
        },
        load(state) {
          value = Number(state.physics)
          loads.push(value)
        },
      })
      return {}
    },
    update: (state) => state,
  }
  const session = createRollbackSession(game, { ...start, players: 2 }, { place: 0 })
  try {
    for (let tick = 0; tick < 5; tick++) session.advance(idleInput)
    expect(value).toBe(5)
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
