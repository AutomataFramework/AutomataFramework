import { expect, test } from 'bun:test'
import { createContext, newState, provide, recordChanges, set, step, timed, timeSystems } from '../../../src/index.ts'
import type { Game, Inputs } from '../../../src/index.ts'

const none: Inputs = [{ down: [], sticks: {} }]
type Counting = { score: number; phase: string; bag: string[] }

// Each tick adds a point; every third tick the phase flips and the bag grows, so some ticks change more than one key.
const counting: Game<Counting> = {
  init: () => ({ score: 0, phase: 'calm', bag: [] }),
  update: (state) => state,
  systems: {
    update: [
      set<Counting>('count', [
        (state) => {
          state.store.setKey('score', state.game.score + 1)
          if (state.game.score % 3 === 0) {
            state.store.setKey('phase', state.game.phase === 'calm' ? 'busy' : 'calm')
            state.store.setKey('bag', [...state.game.bag, `gem ${state.game.score}`])
          }
        },
      ]),
    ],
  },
}

test('each changed key of the game state is kept with its tick, its value before and after, newest first', () => {
  const own = createContext()
  provide(own, () => {
    const state = newState(counting, { players: 1, seed: 1 })
    const changes = recordChanges(() => state.tick)
    for (let tick = 0; tick < 3; tick += 1) step(counting, state, none)
    expect(changes()).toEqual([
      { tick: 2, key: 'bag', before: [], after: ['gem 3'] },
      { tick: 2, key: 'phase', before: 'calm', after: 'busy' },
      { tick: 2, key: 'score', before: 2, after: 3 },
      { tick: 1, key: 'score', before: 1, after: 2 },
      { tick: 0, key: 'score', before: 0, after: 1 },
    ])
  })
})

test('only the last 20 are kept, and a write of the same value is not a change', () => {
  const own = createContext()
  provide(own, () => {
    const state = newState(counting, { players: 1, seed: 1 })
    const changes = recordChanges(() => state.tick)
    state.store.setKey('score', 0)
    expect(changes()).toEqual([])
    for (let tick = 0; tick < 30; tick += 1) step(counting, state, none)
    expect(changes()).toHaveLength(20)
    expect(changes()[0]).toMatchObject({ tick: 29, key: 'bag' })
    expect(changes()[0]?.after).toHaveLength(10)
  })
})

test('a named timer keeps how long its part took, only while ?debug has given a clock', () => {
  provide(createContext(), () => {
    expect(timed('find a path', () => 7)).toBe(7)
  })
  const own = createContext()
  provide(own, () => {
    let now = 0
    const times = timeSystems(() => (now += 4))
    expect(times().named.size).toBe(0)
    expect(timed('find a path', () => 'route')).toBe('route')
    expect([...times().named]).toEqual([['find a path', 4]])
  })
})
