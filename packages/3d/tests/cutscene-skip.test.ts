// Criterion 7, the hardest test to fool: skipping the blockout's cutscene at any tick lands in the very state that
// watching it to the end does, tick included, while a crate hangs mid-fall and the game's timer was running.
import { beforeAll, expect, test } from 'bun:test'
import { type Cutscene, type State, content, hashState, newState, step } from '@automataframework/core'
import { bodyAt, bodySpeed } from '@automataframework/physics'
import { type Blockout, rules } from './fixtures/blockout/src/play.ts'
import { input, loadBlockout } from './lib/blockout.ts'

beforeAll(loadBlockout)

const up = input({ move: [0, -1] })
const still = input()
const skip = input({}, ['skip'])

/** A fresh game walked up to the gate, stopped on the tick its cutscene starts. */
function atTheGate(): State<Blockout> {
  let state = newState(rules, { players: 1, seed: 3 })
  for (let n = 0; n < 2000 && !state.cutscene; n += 1) state = step(rules, state, up)
  if (!state.cutscene) throw new Error('The walk never reached the gate.')
  return state
}

function watched(): { hash: string; state: State<Blockout> } {
  let state = atTheGate()
  while (state.cutscene) state = step(rules, state, still)
  return { hash: hashState(state as State<unknown>), state }
}

test('the cutscene starts with a crate falling and the timer running', () => {
  const state = atTheGate()
  expect(state.game.timer).toBeGreaterThan(100)
  const crate = state.game.crate as number
  expect(bodyAt(crate)[1]).toBeGreaterThan(2)
  expect(bodySpeed(crate)[1]).toBeLessThan(0)
})

test('skipping on any tick of the cutscene gives the same state as watching it to the end', () => {
  const end = watched()
  expect(end.state.cutscene).toBeNull()
  const length = content<Cutscene>('gate').length
  for (let wait = 0; wait < length; wait += 1) {
    let state = atTheGate()
    for (let n = 0; n < wait; n += 1) state = step(rules, state, still)
    expect(state.cutscene).not.toBeNull()
    state = step(rules, state, skip)
    expect({ wait, cutscene: state.cutscene }).toEqual({ wait, cutscene: null })
    expect({ wait, hash: hashState(state as State<unknown>) }).toEqual({ wait, hash: end.hash })
  }
})

test('while it plays nothing moves; after it, the player walks, the crate falls on and the objective shows', () => {
  const start = atTheGate()
  const [timer, crate] = [start.game.timer, start.game.crate as number]
  const height = bodyAt(crate)[1]
  let state = start
  for (let n = 0; n < 40; n += 1) state = step(rules, state, still)
  expect(state.game.timer).toBe(timer)
  expect(bodyAt(crate)[1]).toBe(height)
  state = step(rules, state, skip)
  expect(state.objective).toBe('findTheFlagGoal')
  expect(state.game.gateOpen).toBe(true)
  const at = [...state.game.player]
  state = step(rules, state, up)
  expect(state.game.player).not.toEqual(at)
  expect(state.game.timer).toBe(timer + 1)
  expect(bodyAt(crate)[1]).toBeLessThan(height)
})
