import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type State,
  createSaves,
  newState,
  secondsFromTicks,
  step,
  ticksFromSeconds,
  ticksPerSecond,
  timerAfter,
  timerDone,
  timerLeft,
  timerShare,
} from '../../../src/index.ts'

test('ticksFromSeconds and secondsFromTicks use the one step rate', () => {
  expect(ticksPerSecond).toBe(60)
  expect(ticksFromSeconds(1)).toBe(ticksPerSecond)
  expect(ticksFromSeconds(0.4)).toBe(24)
  expect(ticksFromSeconds(0.0101)).toBe(1)
  expect(secondsFromTicks(90)).toBe(1.5)
})

test('a timer is done on exactly its tick, counts its ticks down to 0 and stays, its share runs 0 to 1', () => {
  const simulation = testSimulation()
  const clock = simulation.state
  clock.tick = 100
  const timer = timerAfter(simulation, 10)
  expect(timer).toBe(110)
  const seen: [boolean, number, number][] = []
  for (; clock.tick <= 113; clock.tick += 1)
    seen.push([timerDone(simulation, timer), timerLeft(simulation, timer), timerShare(simulation, timer, 10)])
  expect(seen.map(([done]) => done)).toEqual([...Array.from({ length: 10 }, () => false), true, true, true, true])
  expect(seen.map(([, left]) => left)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0])
  expect(seen[0]?.[2]).toBe(0)
  expect(seen[5]?.[2]).toBe(0.5)
  expect(seen[10]?.[2]).toBe(1)
  for (const [, , share] of seen) expect(share >= 0 && share <= 1).toBe(true)
  // Asked before it was started (a timer loaded with a later tick), the share is still not under 0.
  clock.tick = 0
  expect(timerShare(simulation, timer, 10)).toBe(0)
})

test('a timer of length 0 is done at once with a share of 1', () => {
  const simulation = testSimulation()
  const clock = simulation.state
  clock.tick = 5
  const timer = timerAfter(simulation, 0)
  expect(timerDone(simulation, timer)).toBe(true)
  expect(timerLeft(simulation, timer)).toBe(0)
  expect(timerShare(simulation, timer, 0)).toBe(1)
})

type Bell = { bell: number; rang: number[] }
/** Rings every 25 ticks: a cooldown is a timer started again when it is done. */
const bell: Game<Bell> = {
  init: () => ({ bell: 25, rang: [] }),
  update(state: State<Bell>, _inputs, simulation) {
    if (timerDone(simulation, state.game.bell)) {
      state.store.setKey('rang', [...state.game.rang, state.tick])
      state.store.setKey('bell', timerAfter(simulation, 25))
    }
    return state
  },
}
const none = [{ down: [], sticks: {} }]

test('a game that keeps a timer in its state, saved and loaded half way, rings on the same ticks', () => {
  let straight = newState(bell, { players: 1, seed: 1 })
  for (let tick = 0; tick < 120; tick += 1) straight = step(bell, straight, none)

  let first = newState(bell, { players: 1, seed: 1 })
  for (let tick = 0; tick < 60; tick += 1) first = step(bell, first, none)
  const kept = new Map<string, string>()
  const saves = createSaves(
    { get: (key) => kept.get(key) ?? null, set: (key, value) => void kept.set(key, value), remove: () => {} },
    'bell',
    () => 0,
  )
  expect(saves.write('1', first as State<unknown>).ok).toBe(true)
  const loaded = saves.read('1')
  if (!loaded.ok) throw new Error('the save did not load')
  let after = loaded.value as State<Bell>
  for (let tick = 60; tick < 120; tick += 1) after = step(bell, after, none)

  expect(straight.game.rang).toEqual([25, 50, 75, 100])
  expect(after.game.rang).toEqual(straight.game.rang)
})
