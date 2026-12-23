import { hostOf } from '@automataframework/core'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  createFeed,
  hashState,
  hudEvent,
  hudWhile,
  takeFeedback,
  hint,
  inReach,
  newState,
  nextHoldTicks,
  nextLit,
  step,
  takeHints,
} from '../../../src/index.ts'

/** A fresh inputs list for one tick: the shell hands `step` a new one every tick. */
const none = (): Inputs => [{ down: [], sticks: {} }]

type Chest = { opened: number }
/** A game that asks for two buttons on a chest every tick, or does not, and otherwise does the same. */
const chest = (asks: boolean): Game<Chest> => ({
  init: () => ({ opened: 0 }),
  update(state: State<Chest>, _inputs, simulation) {
    if (asks) {
      hint(simulation, { label: 'open', at: { x: 40, y: 30 }, thing: 'chest', lit: true })
      hint(simulation, { label: 'kick', at: { x: 40, y: 30 }, thing: 'chest' })
    }
    if (state.tick % 7 === 0) state.store.setKey('opened', state.game.opened + 1)
    return state
  },
})

test('hint keeps one list for the tick in the order asked, takeHints hands it over and forgets it', () => {
  let state = newState(chest(true), { players: 1, seed: 1 })
  state = step(chest(true), state, none())
  expect(takeHints(testSimulation(hostOf(state)))).toEqual([
    { label: 'open', at: { x: 40, y: 30 }, thing: 'chest', lit: true },
    { label: 'kick', at: { x: 40, y: 30 }, thing: 'chest' },
  ])
  expect(takeHints(testSimulation(hostOf(state)))).toEqual([])
})

test('inReach reads the current tick without draining hints', () => {
  const game: Game<Chest> = {
    init: () => ({ opened: 0 }),
    update(state, _inputs, simulation) {
      expect(inReach(simulation)).toBe(false)
      hint(simulation, { label: 'open', at: { x: 40, y: 30 } })
      expect(inReach(simulation)).toBe(true)
      return state
    },
  }
  const state = newState(game, { players: 1, seed: 1 })
  const simulation = testSimulation(hostOf(state))
  step(game, state, none())
  step(game, state, none())
  expect(inReach(simulation)).toBe(true)
  expect(takeHints(simulation)).toHaveLength(1)
  expect(inReach(simulation)).toBe(false)
})

test('two ticks with no take between give only the newest tick list', () => {
  let state = newState(chest(true), { players: 1, seed: 1 })
  state = step(chest(true), state, none())
  state = step(chest(true), state, none())
  expect(takeHints(testSimulation(hostOf(state))).map((one) => one.label)).toEqual(['open', 'kick'])
})

test('a held feed hands every tick the same inputs object, and still each tick has its own list', () => {
  const feed = createFeed()
  feed.hold([{ down: [], sticks: {} }])
  let state = newState(chest(true), { players: 1, seed: 1 })
  for (let tick = 0; tick < 3; tick += 1) state = step(chest(true), state, feed.next(none))
  expect(takeHints(testSimulation(hostOf(state))).map((one) => one.label)).toEqual(['open', 'kick'])
})

test('a newest tick that asks nothing hands over nothing, even when an older tick asked and nobody took it', () => {
  let state = newState(chest(true), { players: 1, seed: 1 })
  state = step(chest(true), state, none())
  state = step(chest(false), state, none())
  expect(takeHints(testSimulation(hostOf(state)))).toEqual([])
})

test('with none marked lit, the first is lit', () => {
  const queueSimulation = testSimulation()

  newState(chest(false), { players: 1, seed: 1 })
  hint(queueSimulation, { label: 'read', at: { x: 1, y: 2 } })
  hint(queueSimulation, { label: 'take', at: { x: 1, y: 2 }, hold: 0.5 })
  expect(takeHints(queueSimulation)).toEqual([
    { label: 'read', at: { x: 1, y: 2 }, lit: true },
    { label: 'take', at: { x: 1, y: 2 }, hold: 0.5 },
  ])
})

test('at most 32 are kept, so a game in Node or a replay that nobody takes from cannot fill memory', () => {
  const queueSimulation = testSimulation()

  newState(chest(false), { players: 1, seed: 1 })
  for (let index = 0; index < 1000; index += 1)
    hint(queueSimulation, { label: `action${index}`, at: { x: index, y: 0 } })
  const taken = takeHints(queueSimulation)
  expect(taken.length).toBe(32)
  expect(taken[0]?.label).toBe('action0')
})

/** The hash after 60 ticks of the chest game. */
function play(asks: boolean): string {
  let state = newState(chest(asks), { players: 1, seed: 5 })
  for (let tick = 0; tick < 60; tick += 1) state = step(chest(asks), state, none())
  return hashState(state)
}

test('a play hash is the same with and without its hint calls', () => {
  expect(play(true)).toBe(play(false))
})

// Two things in reach: the first has three actions (0, 1, 2), the second two (3, 4).
const counts = [3, 2]

/** A press of `next` that began on `began`, then held: the lit one on the hold tick. The down tick moved it on first. */
const hold = (began: number, list = counts): number =>
  nextLit(nextLit(began, list, true, 0), list, false, nextHoldTicks)

test('nextLit: only the down tick and the one hold tick change the lit one', () => {
  expect(nextLit(0, counts, true, 0)).toBe(1)
  expect(nextLit(1, counts, false, 10)).toBe(1)
  expect(nextLit(1, counts, false, nextHoldTicks)).toBe(3)
  expect(nextLit(3, counts, false, nextHoldTicks + 1)).toBe(3)
  expect(nextLit(3, counts, false, 0)).toBe(3)
  expect(nextHoldTicks).toBe(24)
})

test('nextLit: a tap lights the next one, rolling from a thing last action to the next thing first, round again', () => {
  expect(nextLit(1, counts, true, 0)).toBe(2)
  expect(nextLit(2, counts, true, 0)).toBe(3)
  expect(nextLit(4, counts, true, 0)).toBe(0)
})

test('nextLit: a hold jumps to the first action of the thing after the one lit when the press began, once', () => {
  expect(hold(0)).toBe(3)
  expect(hold(1)).toBe(3)
  // From the first thing's last action the tap already reached the second thing: it does not jump again.
  expect(hold(2)).toBe(3)
  expect(hold(3)).toBe(0)
  expect(hold(4)).toBe(0)
  // One thing in reach: nothing to jump to.
  expect(hold(1, [3])).toBe(2)
  // Three things, round again.
  expect(hold(2, [1, 1, 1])).toBe(0)
  expect(hold(0, [1, 1, 1])).toBe(1)
})

test('nextLit with nothing in reach gives the lit one back', () => {
  expect(nextLit(0, [], true, 0)).toBe(0)
  expect(nextLit(0, [], false, nextHoldTicks)).toBe(0)
})

test('H11 H12: peeks and HUD feedback leave the same game hash', () => {
  const game = chest(false)
  function run(show: boolean) {
    let state = newState(game, { players: 1, seed: 5 })
    for (let tick = 0; tick < 60; tick++) {
      const inputs = none()
      if (show && tick % 6 === 0) inputs[0]!.down.push('peek')
      state = step(game, state, inputs)
      if (show) {
        const queueSimulation = testSimulation()

        hudEvent(queueSimulation, 'hit', 1)
        hudWhile(queueSimulation, 'combat')
        expect(takeFeedback(queueSimulation)).toEqual([
          { type: 'hud', name: 'hit', player: 1 },
          { type: 'hud', name: 'combat', held: true },
        ])
      }
    }
    return hashState(state)
  }
  expect(run(true)).toEqual(run(false))
})
