import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  createSaves,
  hashState,
  isDown,
  newState,
  recordPlay,
  replayPlay,
  stateMachine,
  step,
  timerAfter,
  timerDone,
  wasPressed,
} from '../../../src/index.ts'

/** A box that walks while `right` is down and opens a chest on `use`; the chest takes 30 ticks to open. */
type Box = { x: number; opened: number; openUntil: number; stack: string[] }

const box = stateMachine<State<Box>>({
  ground: {},
  standing: { parent: 'ground' },
  walking: { parent: 'ground', update: (state) => state.store.setKey('x', state.game.x + 2) },
  opening: {
    enter: (state) => state.store.setKey('openUntil', timerAfter(state, 30)),
    leave: (state) => state.store.setKey('opened', state.game.opened + 1),
  },
})

const game: Game<Box> = {
  init: () => ({ x: 0, opened: 0, openUntil: 0, stack: ['standing'] }),
  update(state) {
    // The stack is the game's own plain list: copied, changed by the machine, and written back through the store.
    const stack = [...state.game.stack]
    if (box.isIn(stack, 'ground')) {
      if (wasPressed('use')) box.push(stack, 'opening', state)
      else box.replace(stack, isDown('right') ? 'walking' : 'standing', state)
    } else if (timerDone(state, state.game.openUntil)) box.pop(stack, state)
    box.update(stack, state)
    state.store.setKey('stack', stack)
    return state
  },
}

/** Walk right for 20 ticks, press use on tick 20, walk again from tick 70, to tick 120. */
const script: Inputs[] = Array.from({ length: 120 }, (_, tick) => [
  { down: [...(tick < 20 || tick >= 70 ? ['right'] : []), ...(tick === 20 ? ['use'] : [])], sticks: {} },
])

test('a game that keeps a stack in its state, saved while two states are stacked, ends on the same hash', () => {
  let straight = newState(game, { players: 1, seed: 4 })
  for (const inputs of script) straight = step(game, straight, inputs)

  let first = newState(game, { players: 1, seed: 4 })
  for (const inputs of script.slice(0, 35)) first = step(game, first, inputs)
  expect(first.game.stack).toEqual(['walking', 'opening'])
  const kept = new Map<string, string>()
  const saves = createSaves(
    { get: (key) => kept.get(key) ?? null, set: (key, value) => void kept.set(key, value), remove: () => {} },
    'box',
    () => 0,
  )
  expect(saves.write('1', first as State<unknown>).ok).toBe(true)
  const loaded = saves.read('1')
  if (!loaded.ok) throw new Error('the save did not load')
  let after = loaded.value as State<Box>
  for (const inputs of script.slice(35)) after = step(game, after, inputs)

  expect(straight.game.opened).toBe(1)
  expect(straight.game.stack).toEqual(['walking'])
  expect(hashState(after)).toBe(hashState(straight))
})

test('a replay of the round matches', () => {
  const recorder = recordPlay(game, { players: 1, seed: 4 })
  for (const inputs of script) recorder.push(inputs)
  const replayed = replayPlay(game, recorder.finish())
  expect(replayed.same).toBe(true)
  expect(replayed.state.game.stack).toEqual(['walking'])
})
