import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  drawFrame,
  hashState,
  newState,
  set,
  step,
  stepShare,
} from '../../../src/index.ts'

// Step 8, criterion 2: `drawFrame` keeps the share of a step owed in the running game's context, and `stepShare()`
// reads it there. It is not in the state or the hash.

const none: Inputs = [{ down: [], sticks: {} }]

function readingGame(seen: number[]): Game<{ n: number }> {
  return {
    init: () => ({ n: 0 }),
    update: (state: State<{ n: number }>) => state,
    draw: () => {
      seen.push(stepShare())
    },
    systems: { draw: [set<{ n: number }>('read the share', [() => void seen.push(stepShare())])] },
  }
}

test('stepShare() inside a draw reads the share drawFrame was handed', () => {
  const seen: number[] = []
  const game = readingGame(seen)
  const state = newState(game, { players: 1, seed: 1 })
  drawFrame(game, state, 0.25)
  drawFrame(game, state, 0.75)
  expect(seen).toEqual([0.25, 0.25, 0.75, 0.75])
})

test('drawFrame with no share draws at 1', () => {
  const seen: number[] = []
  const game = readingGame(seen)
  drawFrame(game, newState(game, { players: 1, seed: 1 }))
  expect(seen).toEqual([1, 1])
})

test('outside a draw stepShare() reads 1', () => {
  const seen: number[] = []
  const game = readingGame(seen)
  const state = newState(game, { players: 1, seed: 1 })
  expect(stepShare()).toBe(1)
  drawFrame(game, state, 0.4)
  expect(stepShare()).toBe(1)
})

test('the share is in neither the state nor its hash', () => {
  const game = readingGame([])
  let state = newState(game, { players: 1, seed: 1 })
  state = step(game, state, none)
  const before = { hash: hashState(state), text: JSON.stringify(state) }
  drawFrame(game, state, 0.3)
  expect(hashState(state)).toBe(before.hash)
  expect(JSON.stringify(state)).toBe(before.text)
})
