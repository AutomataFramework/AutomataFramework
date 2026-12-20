import { expect, test } from 'bun:test'
import {
  type Game,
  context,
  createContext,
  newState,
  provide,
  registerPart,
  release,
  reset,
  restoreState,
  serialize,
  set,
  step,
} from '../../../src/index.ts'

const start = { players: 1, seed: 8 }

test('parts run in registration order on the returned state before late systems and the tick increment', () => {
  const own = createContext()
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
  provide(own, () => {
    const state = newState(game, start)
    const first = {
      step() {
        calls.push('first')
      },
    }
    registerPart(first)
    registerPart(first)
    registerPart<{ value: number }>({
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
  })
  release(own)
})

function run(seed: number) {
  const own = createContext()
  const calls: string[] = []
  let value = seed
  const game: Game<{}> = {
    init() {
      registerPart({
        step() {
          value++
        },
        save(state) {
          expect(context()).toBe(own)
          state.physics = value
        },
        load(state) {
          expect(state.world).toBe(own.world)
          value = Number(state.physics)
          calls.push('load')
        },
        stop() {
          expect(context()).toBe(own)
          calls.push('stop')
        },
      })
      return {}
    },
    update: (state) => state,
  }
  const state = provide(own, () => newState(game, start))
  return { own, state, calls, advance: () => provide(own, () => step(game, state, [])), value: () => value }
}

test('save follows the state owner even under a different context and restore rebuilds only its target', () => {
  const first = run(1),
    second = run(10)
  first.advance()
  const saved = provide(second.own, () => structuredClone(serialize(first.state)))
  expect(saved.physics).toBe(2)
  first.advance()
  const restored = provide(first.own, () => restoreState(saved))
  expect(restored.ok).toBe(true)
  expect(first.value()).toBe(2)
  expect(first.calls).toEqual(['load'])
  expect(second.calls).toEqual([])
  expect(serialize(second.state).physics).toBe(10)
  release(first.own)
  release(second.own)
})

test('reset and release stop only the target once and discard all its hooks', () => {
  const first = run(1),
    second = run(10)
  reset(first.own)
  first.advance()
  expect(first.value()).toBe(1)
  expect(serialize(first.state).physics).toBeNull()
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual([])
  second.advance()
  expect(second.value()).toBe(11)
  release(first.own)
  release(second.own)
  release(second.own)
  expect(first.calls).toEqual(['stop'])
  expect(second.calls).toEqual(['stop'])
})

test('a failed stop still releases the remaining parts and context resources', () => {
  const own = createContext()
  const stopped: string[] = []
  provide(own, () => {
    registerPart({
      stop() {
        throw new Error('stop failed')
      },
    })
    registerPart({
      stop() {
        stopped.push('second')
      },
    })
  })
  expect(() => release(own)).toThrow(AggregateError)
  expect(stopped).toEqual(['second'])
  expect(own.parts.size).toBe(0)
  release(own)
})
