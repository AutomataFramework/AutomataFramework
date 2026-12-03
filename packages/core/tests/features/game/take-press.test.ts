import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  context,
  createSaves,
  newState,
  recordPlay,
  replayPlay,
  step,
  takePress,
  wasPressed,
} from '../../../src/index.ts'

type Jumps = { jumps: number[]; pressed: number[] }
/** A game that can jump only every `every` ticks, as a game on the ground can: it asks `takePress` only then. */
const jumper = (every: number): Game<Jumps> => ({
  init: () => ({ jumps: [], pressed: [] }),
  update(state: State<Jumps>) {
    if (wasPressed('jump')) state.store.setKey('pressed', [...state.game.pressed, state.tick])
    if (state.tick % every === 0 && takePress('jump')) state.store.setKey('jumps', [...state.game.jumps, state.tick])
    return state
  },
})
const early = { jump: 12 }
const down: Inputs = [{ down: ['jump'], sticks: {}, early }]
const up: Inputs = [{ down: [], sticks: {}, early }]
/** A press on tick `at` (held one tick), then nothing until `length` ticks have run. */
const pressAt = (at: number, length: number): Inputs[] => Array.from({ length }, (_, tick) => (tick === at ? down : up))

function play(game: Game<Jumps>, inputs: Inputs[]): State<Jumps> {
  let state = newState(game, { players: 1, seed: 1 })
  for (const one of inputs) state = step(game, state, one)
  return state
}

test('a press counts on the tick it went down', () => {
  expect(play(jumper(1), pressAt(3, 10)).game.jumps).toEqual([3])
})

test('a press 12 ticks before the game can take it still counts; at 13 it does not', () => {
  // The game can jump on ticks 0, 20, 40: a press on tick 8 is 12 ticks early, on tick 7 it is 13.
  expect(play(jumper(20), pressAt(8, 30)).game.jumps).toEqual([20])
  expect(play(jumper(20), pressAt(7, 30)).game.jumps).toEqual([])
})

test('one press gives one jump, however often the game asks', () => {
  expect(play(jumper(1), pressAt(2, 20)).game.jumps).toEqual([2])
  // Held down for many ticks: still one press.
  const held = Array.from({ length: 20 }, (_, tick) => (tick >= 2 && tick < 15 ? down : up))
  expect(play(jumper(1), held).game.jumps).toEqual([2])
})

test('with no early time, only a press on this tick counts', () => {
  const plain: Inputs[] = pressAt(8, 30).map((inputs) => inputs.map(({ down: d, sticks }) => ({ down: d, sticks })))
  expect(play(jumper(20), plain).game.jumps).toEqual([])
  expect(play(jumper(1), plain).game.jumps).toEqual([8])
})

/** The jumper, but jumping on player 2's presses. */
const two = (game: Game<Jumps>): Game<Jumps> => ({
  ...game,
  update(state) {
    if (takePress('jump', 1)) state.store.setKey('jumps', [...state.game.jumps, state.tick])
    return state
  },
})

test('each player has their own presses', () => {
  const inputs: Inputs[] = [
    [
      { down: ['jump'], sticks: {} },
      { down: [], sticks: {} },
    ],
    [
      { down: [], sticks: {} },
      { down: ['jump'], sticks: {} },
    ],
  ]
  let state = newState(two(jumper(1)), { players: 2, seed: 1 })
  for (const one of inputs) state = step(two(jumper(1)), state, one)
  expect(state.game.jumps).toEqual([1])
})

test('wasPressed is unchanged by takePress', () => {
  expect(play(jumper(20), pressAt(8, 30)).game.pressed).toEqual([8])
})

test('a new game, and a load, forget a press made before them', () => {
  const game = jumper(20)
  let state = newState(game, { players: 1, seed: 1 })
  for (const one of pressAt(9, 10)) state = step(game, state, one)
  // Saved on tick 10, 1 tick after the press; loaded, the game can jump on tick 20, but the press is gone.
  const store = new Map<string, string>()
  const kept = createSaves(
    { get: (k) => store.get(k) ?? null, set: (k, v) => void store.set(k, v), remove: (k) => void store.delete(k) },
    'jumper',
    () => 0,
  )
  expect(kept.write('1', state as State<unknown>).ok).toBe(true)
  const loaded = kept.read('1')
  if (!loaded.ok) throw new Error('no load')
  let after = loaded.value as State<Jumps>
  for (const one of pressAt(99, 12)) after = step(game, after, one)
  expect(after.game.jumps).toEqual([])
  // A new game starts with no presses either.
  newState(game, { players: 1, seed: 1 })
  expect(context().presses).toEqual([])
})

test('a replay gives the same state tick for tick, whatever the replaying machine has set', () => {
  const game = jumper(20)
  const recorder = recordPlay(game, { players: 1, seed: 3 })
  const states: string[] = []
  for (const one of pressAt(8, 45)) states.push(JSON.stringify(recorder.push(one).game))
  const recorded = recorder.finish()
  // The replaying machine has no early time anywhere: it reads only what is in the recorded inputs.
  const replayed = replayPlay(game, recorded)
  expect(replayed.same).toBe(true)
  expect(replayed.state.game.jumps).toEqual([20])
  expect(JSON.stringify(replayed.state.game)).toBe(states.at(-1) ?? 'no state')
})
