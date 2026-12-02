import { expect, test } from 'bun:test'
import {
  type Game,
  type State,
  cutsceneSchema,
  cutsceneView,
  hashState,
  newState,
  playCutscene,
  step,
} from '../../../src/index.ts'

const file = cutsceneSchema.parse({
  format: 1,
  id: 'intro',
  kind: 'cutscene',
  length: 10,
  steps: [
    { at: 0, say: 'Hello.' },
    { at: 0, shot: { from: [0, 2, 5], to: [0, 0, 0] } },
    { at: 3, set: { path: 'game.door.open', value: true } },
    { at: 5, describe: 'A door creaks.' },
    { at: 8, set: { path: 'objective', value: 'Go in' } },
  ],
})
type G = { ticks: number; door?: { open: boolean } }
const game: Game<G> = {
  init: () => ({ ticks: 0 }),
  update(state) {
    state.game.ticks += 1
    if (state.tick === 2) playCutscene(state as State<unknown>, file)
    return state
  },
}
const none = [{ down: [], sticks: {} }]
const skip = [{ down: ['skip'], sticks: {} }]

test('a 2D game that never plays a cutscene has no cutscene, camera or objective in its state', () => {
  const state = step(game, newState({ ...game, update: (s) => s }, { players: 1, seed: 1 }), none)
  expect(Object.keys(state).toSorted()).toEqual(['game', 'outcome', 'physics', 'players', 'seed', 'tick'])
})

test('a cutscene holds update, shows its lines, and ends on its tick with every set done', () => {
  let state = newState(game, { players: 1, seed: 1 })
  for (let n = 0; n < 3; n += 1) state = step(game, state, none)
  expect(state.cutscene).toEqual({ id: 'intro', tick: 0, endsAt: 13 })
  expect(cutsceneView(state as State<unknown>)).toMatchObject({ caption: 'Hello.', described: '' })
  for (let n = 0; n < 5; n += 1) state = step(game, state, none)
  expect(state.game).toEqual({ ticks: 3, door: { open: true } })
  expect(cutsceneView(state as State<unknown>)?.described).toBe('A door creaks.')
  while (state.cutscene) state = step(game, state, none)
  expect([state.tick, state.objective, cutsceneView(state as State<unknown>)]).toEqual([13, 'Go in', null])
})

test('skip on any tick gives the same state as watching', () => {
  let watch = newState(game, { players: 1, seed: 1 })
  for (let n = 0; n < 3; n += 1) watch = step(game, watch, none)
  while (watch.cutscene) watch = step(game, watch, none)
  for (let wait = 0; wait < 10; wait += 1) {
    let state = newState(game, { players: 1, seed: 1 })
    for (let n = 0; n < 3 + wait; n += 1) state = step(game, state, none)
    state = step(game, state, skip)
    expect(hashState(state as State<unknown>)).toBe(hashState(watch as State<unknown>))
  }
})

test('a cutscene file with a step past its end, or a step that does two things, is a mistake', () => {
  const late = cutsceneSchema.safeParse({ ...file, steps: [{ at: 10, say: 'Late' }] })
  const two = cutsceneSchema.safeParse({ ...file, steps: [{ at: 1, say: 'A', describe: 'B' }] })
  expect([late.success, two.success]).toEqual([false, false])
})
