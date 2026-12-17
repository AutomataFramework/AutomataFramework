import { context } from '../context/context.ts'
import { type Game, type Inputs, type State, attach, setInputs } from './game.ts'
import { updatePlayers } from './players.ts'
import { runGroup } from './systems.ts'

/**
 * One fixed tick with `inputs` as the ones `isDown` reads: the `input` group, the `update` group, the game's `update`,
 * then the `late` group. The browser calls this 60 times a second. Nothing runs once the game has an outcome.
 */
export function step<GameState>(game: Game<GameState>, state: State<GameState>, inputs: Inputs): State<GameState> {
  setInputs(inputs)
  if (state.outcome !== null) return state
  updatePlayers(state, inputs)
  runGroup(game.systems, 'input', state, inputs)
  runGroup(game.systems, 'update', state, inputs)
  const returned = game.update(state, inputs)
  // A game that returns a copy (`{ ...state }`) drops the world and the store, which are kept out of the JSON; put
  // them back, and set the store from the copy so it never goes stale.
  const next = Object.hasOwn(returned, 'store') ? returned : attach(returned)
  runGroup(game.systems, 'late', next, inputs)
  next.tick += 1
  return next
}

/**
 * One drawn frame of the game: its own `draw`, then the `draw` group, so a background the game clears to stays under
 * its things. Not in the hash. The inputs are the last tick's.
 */
export function drawFrame<GameState>(game: Game<GameState>, state: State<GameState>): void {
  game.draw?.(state)
  runGroup(game.systems, 'draw', state, context().now)
}
