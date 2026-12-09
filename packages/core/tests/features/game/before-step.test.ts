import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  beforeStep,
  context,
  newState,
  set,
  step,
  win,
} from '../../../src/index.ts'

// Step 8, criterion 3: a hook before each step (Observer). The listener hears the state before the systems run.

const none: Inputs = [{ down: [], sticks: {} }]
type Count = { n: number }

function countingGame(heard: string[], winAt = Number.POSITIVE_INFINITY): Game<Count> {
  return {
    init: () => ({ n: 0 }),
    update(state: State<Count>) {
      heard.push(`update ${state.tick}`)
      if (state.tick === winAt) win(state)
      return state
    },
    systems: { input: [set<Count>('input', [(state) => void heard.push(`input ${state.tick}`)])] },
  }
}

test('called once per step, before the input group, with the state before the step', () => {
  const heard: string[] = []
  const game = countingGame(heard)
  let state = newState(game, { players: 1, seed: 1 })
  const off = beforeStep((before) => heard.push(`before ${before.tick}`))
  state = step(game, state, none)
  state = step(game, state, none)
  off()
  expect(heard).toEqual(['before 0', 'input 0', 'update 0', 'before 1', 'input 1', 'update 1'])
})

test('once taken off, the listener is not called', () => {
  const heard: string[] = []
  const game = countingGame([])
  let state = newState(game, { players: 1, seed: 1 })
  const off = beforeStep((before) => heard.push(`before ${before.tick}`))
  state = step(game, state, none)
  off()
  step(game, state, none)
  expect(heard).toEqual(['before 0'])
})

test('not called once the game has an outcome', () => {
  const heard: string[] = []
  const game = countingGame([], 1)
  let state = newState(game, { players: 1, seed: 1 })
  const off = beforeStep((before) => heard.push(`before ${before.tick}`))
  for (let n = 0; n < 5; n += 1) state = step(game, state, none)
  off()
  expect(state.outcome).toBe('win')
  expect(heard).toEqual(['before 0', 'before 1'])
})

test('with no listener a step is as it was', () => {
  const heard: string[] = []
  const game = countingGame(heard)
  const state = step(game, newState(game, { players: 1, seed: 1 }), none)
  expect(state.tick).toBe(1)
  expect(heard).toEqual(['input 0', 'update 0'])
})

test('a new game keeps the listener: it belongs to the running game, not to one state', () => {
  const heard: number[] = []
  const game = countingGame([])
  const off = beforeStep((before) => heard.push(before.tick))
  step(game, newState(game, { players: 1, seed: 1 }), none)
  step(game, newState(game, { players: 1, seed: 2 }), none)
  off()
  expect(heard).toEqual([0, 0])
  expect(context().beforeStep.size).toBe(0)
})
