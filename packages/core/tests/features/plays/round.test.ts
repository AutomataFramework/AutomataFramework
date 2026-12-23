import { hostOf, createSimulationHost } from '../../../src/index.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type Round,
  type State,
  checkpoint,
  hashState,
  newState,
  position2D,
  random,
  recordRound,
  restoreState,
  seekRound,
  serialize,
  slowMotion,
  step,
  takeCheckpoint,
  takeSlowMotion,
  takePress,
  wasPressed,
} from '../../../src/index.ts'

// Step 8, criterion 5: a round kept as events (its inputs, in runs) from a first Memento, with a Memento every 300
// ticks, and any moment of it found again exactly.

type Runner = { score: number; jumps: number }
// Reads presses across ticks (`wasPressed`, `takePress` with early time), random numbers and things in the world, so
// a Memento that left out any of them would give another hash.
const runner: Game<Runner> = {
  traits: [position2D],
  init(_start, world) {
    world.spawn(position2D({ x: 0, y: 0 }))
    return { score: 0, jumps: 0 }
  },
  update(state: State<Runner>, _inputs, simulation) {
    // Only "on the ground" every 6th tick, so a press often waits across a Memento to be taken.
    if (state.tick % 6 === 0 && takePress(simulation, 'jump')) state.store.setKey('jumps', state.game.jumps + 1)
    if (wasPressed(simulation, 'dash'))
      state.store.setKey('score', state.game.score + Math.floor(random(simulation) * 10))
    for (const entity of state.world.query(position2D)) {
      const at = entity.get(position2D) as { x: number; y: number }
      entity.set(position2D, { x: at.x + (state.game.jumps % 3), y: (at.y + state.tick) % 97 })
    }
    if (state.tick % 400 === 399) state.world.spawn(position2D({ x: state.tick, y: 1 }))
    if (state.tick % 250 === 120) {
      checkpoint(simulation)
      slowMotion(simulation, 0.5)
    }
    return state
  },
}

// Inputs that change often and hold for a while, from a seed, so the runs are many and uneven.
function inputsFor(ticks: number, seed: number): Inputs[] {
  let value = seed
  const next = (): number => {
    value = (value * 1103515245 + 12345) % 2147483648
    return value / 2147483648
  }
  const made: Inputs[] = []
  let held: Inputs = [{ down: [], sticks: {} }]
  for (let tick = 0; tick < ticks; tick += 1) {
    if (next() < 0.1) {
      const down = [next() < 0.5 ? 'jump' : '', next() < 0.4 ? 'dash' : ''].filter((name) => name !== '')
      held = [{ down, sticks: {}, early: { jump: 4 } }]
    }
    made.push(held)
  }
  return made
}

type Played = {
  round: Round
  hashes: Map<number, string>
  marks: number[]
  end: State<Runner>
}

// The hash is noted at every tick, or only at the ticks `hashAt` names, where hashing all would be slow.
function playRound(
  begin: State<Runner>,
  inputs: Inputs[],
  options?: Parameters<typeof recordRound>[1],
  hashAt: (tick: number) => boolean = () => true,
): Played {
  let state = begin
  const recorder = recordRound(state, options)
  const hashes = new Map([[state.tick, hashState(state)]])
  const marks: number[] = []
  for (const tickInputs of inputs) {
    recorder.note(tickInputs)
    state = step(runner, state, structuredClone(tickInputs))
    const marked = takeCheckpoint(testSimulation(hostOf(state)))
    if (marked) marks.push(state.tick)
    recorder.stepped(state, marked)
    if (hashAt(state.tick)) hashes.set(state.tick, hashState(state))
  }
  return { round: recorder.finish(state), hashes, marks, end: state }
}

const ticksKept = (round: Round): number =>
  round.parts.flatMap((part) => part.runs).reduce((ticks, [count]) => ticks + count, 0)

const fixture = (): Played => playRound(newState(runner, { players: 1, seed: 7 }), inputsFor(2000, 3))

test('a seek to every 37th tick gives that tick hash', () => {
  using playback = createSimulationHost()

  const { round, hashes } = fixture()
  for (let tick = 0; tick <= 2000; tick += 37) {
    expect({ tick, hash: hashState(seekRound(runner, round, tick, playback)) }).toEqual({
      tick,
      hash: hashes.get(tick) ?? 'not noted',
    })
  }
})

test("a seek to the end gives the end's hash and tick", () => {
  using playback = createSimulationHost()

  const { round, end } = fixture()
  // Read before the seek: a seek puts its state into the running game's one world.
  expect(round.end).toEqual({ tick: 2000, hash: hashState(end) })
  const state = seekRound(runner, round, round.last, playback)
  expect(state.tick).toBe(2000)
  expect(hashState(state)).toBe(round.end?.hash as string)
})

test('seeks back and forth in any order agree', () => {
  using playback = createSimulationHost()

  const { round, hashes } = fixture()
  for (const tick of [1999, 3, 1200, 1199, 300, 299, 301, 0, 1650, 600, 2000, 17]) {
    expect({ tick, hash: hashState(seekRound(runner, round, tick, playback)) }).toEqual({
      tick,
      hash: hashes.get(tick) ?? 'not noted',
    })
  }
})

test('stepping on from a seek goes on exactly as the round did', () => {
  using playback = createSimulationHost()

  const { round, hashes } = fixture()
  const inputs = inputsFor(2000, 3)
  let state = seekRound(runner, round, 905, playback)
  for (let tick = 905; tick < 1000; tick += 1) state = step(runner, state, structuredClone(inputs[tick] as Inputs))
  expect(hashState(state)).toBe(hashes.get(1000) as string)
})

test('a round begun from a loaded state agrees', () => {
  using playback = createSimulationHost()

  const inputs = inputsFor(1500, 5)
  let state = newState(runner, { players: 1, seed: 2 })
  for (const tickInputs of inputs.slice(0, 500)) state = step(runner, state, structuredClone(tickInputs))
  const saved = structuredClone(serialize(state))
  newState(runner, { players: 1, seed: 9 })
  const loaded = restoreState<Runner>(saved, hostOf(state))
  if (!loaded.ok) throw new Error(loaded.missing)
  const { round, hashes } = playRound(loaded.state, inputs.slice(500))
  expect(round.first).toBe(500)
  expect(round.last).toBe(1500)
  for (const tick of [500, 501, 777, 1100, 1500]) {
    expect({ tick, hash: hashState(seekRound(runner, round, tick, playback)) }).toEqual({
      tick,
      hash: hashes.get(tick) ?? 'not noted',
    })
  }
})

test('a round of 40,000 ticks holds 36,000 or fewer, and every seek inside it agrees', () => {
  using playback = createSimulationHost()

  const sampled = [4200, 4201, 20_001, 33_333, 39_999, 40_000]
  const { round, hashes } = playRound(
    newState(runner, { players: 1, seed: 1 }),
    inputsFor(40_000, 11),
    undefined,
    (tick) => sampled.includes(tick),
  )
  expect(round.last).toBe(40_000)
  expect(round.first).toBe(4200)
  expect(round.last - round.first).toBeLessThanOrEqual(36_000)
  expect(ticksKept(round)).toBe(round.last - round.first)
  expect(round.parts[0]?.memento.tick).toBe(round.first)
  for (const tick of sampled) {
    expect({ tick, hash: hashState(seekRound(runner, round, tick, playback)) }).toEqual({
      tick,
      hash: hashes.get(tick) ?? 'not noted',
    })
  }
  expect(round.marks.length).toBeGreaterThan(0)
  expect(round.marks.every((tick) => tick >= round.first)).toBe(true)
}, 30_000)

test('the marks are the ticks checkpoint() was called on, in order', () => {
  const { round, marks } = fixture()
  expect(marks.length).toBe(8)
  expect(round.marks).toEqual(marks)
})

test('a tick outside the round is held to its nearest end', () => {
  using playback = createSimulationHost()

  const { round, hashes } = fixture()
  expect(seekRound(runner, round, -50, playback).tick).toBe(0)
  expect(hashState(seekRound(runner, round, 99_999, playback))).toBe(hashes.get(2000) as string)
})

test('a smaller round keeps its own numbers: a Memento every 10 ticks and at most 100', () => {
  using playback = createSimulationHost()

  const { round, hashes } = playRound(newState(runner, { players: 1, seed: 1 }), inputsFor(345, 2), {
    every: 10,
    most: 100,
  })
  expect(round.last - round.first).toBeLessThanOrEqual(100)
  expect(round.first).toBe(250)
  for (let tick = round.first; tick <= round.last; tick += 1) {
    expect(hashState(seekRound(runner, round, tick, playback))).toBe(hashes.get(tick) as string)
  }
})

test('a step after the outcome is not kept', () => {
  const ending: Game<Runner> = {
    ...runner,
    update: (state) => (state.tick === 5 ? { ...state, outcome: 'win' } : state),
  }
  let state = newState(ending, { players: 1, seed: 1 })
  const recorder = recordRound(state)
  for (let n = 0; n < 10; n += 1) {
    recorder.note([{ down: [], sticks: {} }])
    state = step(ending, state, [{ down: [], sticks: {} }])
    recorder.stepped(state, false)
  }
  const round = recorder.finish(state)
  expect(round.last).toBe(6)
  expect(ticksKept(round)).toBe(6)
})

test('a checkpoint or slow moment asked during a jump is cleared: a jump is not play', () => {
  using playback = createSimulationHost()

  const { round } = fixture()
  // The step from tick 120 to 121 calls checkpoint() and slowMotion(0.5); a seek to 121 ends on that very step.
  seekRound(runner, round, 121, playback)
  expect(takeCheckpoint(testSimulation(playback))).toBe(false)
  expect(takeSlowMotion(testSimulation(playback))).toBe(1)
  // Played as it was, the same step marks both.
  let state = seekRound(runner, round, 120, playback)
  state = step(runner, state, structuredClone(inputsFor(2000, 3)[120] as Inputs))
  expect(state.tick).toBe(121)
  expect(takeCheckpoint(testSimulation(playback))).toBe(true)
  expect(takeSlowMotion(testSimulation(playback))).toBe(0.5)
})
