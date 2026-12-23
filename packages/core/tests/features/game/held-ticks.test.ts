import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { type Game, type Inputs, type State, heldTicks, newState, step } from '../../../src/index.ts'

type Held = { seen: number[][] }
/** Writes down, each tick, how long `use` has been held by player 1 and by player 2. */
const watcher: Game<Held> = {
  init: () => ({ seen: [] }),
  update(state: State<Held>, _inputs, simulation) {
    state.store.setKey('seen', [...state.game.seen, [heldTicks(simulation, 'use'), heldTicks(simulation, 'use', 1)]])
    return state
  },
}
const both = (first: boolean, second: boolean): Inputs => [
  { down: first ? ['use'] : [], sticks: {} },
  { down: second ? ['use'] : [], sticks: {} },
]

test('heldTicks is 0 while up and on the down tick, counts 1 a tick while down, and is 0 on the tick after; per player', () => {
  let state = newState(watcher, { players: 2, seed: 1 })
  const inputs = [
    both(false, false),
    both(true, false),
    both(true, true),
    both(true, true),
    both(false, true),
    both(false, false),
    both(true, false),
  ]
  for (const one of inputs) state = step(watcher, state, one)
  expect(state.game.seen).toEqual([
    [0, 0],
    [0, 0],
    [1, 0],
    [2, 1],
    [0, 2],
    [0, 0],
    [0, 0],
  ])
})

test('heldTicks of an action never pressed is 0', () => {
  const queueSimulation = testSimulation()

  newState(watcher, { players: 1, seed: 1 })
  expect(heldTicks(queueSimulation, 'jump')).toBe(0)
  expect(heldTicks(queueSimulation, 'jump', 3)).toBe(0)
})
