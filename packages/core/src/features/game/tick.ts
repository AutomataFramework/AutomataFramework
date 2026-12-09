import { type Context, context } from '../context/context.ts'
import { type Game, type Inputs, type State, attach, setInputs } from './game.ts'
import { runGroup } from './systems.ts'

/**
 * One fixed tick with `inputs` as the ones `isDown` reads: what listens before each step (`beforeStep`), the `input`
 * group, the `update` group, the game's `update`, then the `late` group. The browser calls this 60 times a second.
 * Nothing runs once the game has an outcome.
 */
export function step<GameState>(game: Game<GameState>, state: State<GameState>, inputs: Inputs): State<GameState> {
  setInputs(inputs)
  if (state.outcome !== null) return state
  for (const listener of context().beforeStep) listener(state as never)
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
 * Has `listener` hear the state at the start of each step of the running game, before its systems run (Observer).
 * It stays across new games and loads. Gives back the call that takes it off.
 */
export function beforeStep<GameState>(
  listener: (state: State<GameState>) => void,
  own: Context = context(),
): () => void {
  own.beforeStep.add(listener)
  return () => {
    own.beforeStep.delete(listener)
  }
}

/**
 * One drawn frame of the game: its own `draw`, then the `draw` group, so a background the game clears to stays under
 * its things. `share` is how far along the next step the frame is (the loop's; 1 for a still picture), which
 * `stepShare()` reads while it draws. Not in the hash. The inputs are the last tick's.
 */
export function drawFrame<GameState>(game: Game<GameState>, state: State<GameState>, share = 1): void {
  const own = context()
  own.share = share
  try {
    game.draw?.(state)
    runGroup(game.systems, 'draw', state, own.now)
  } finally {
    own.share = 1
  }
}

/**
 * How far along the next step this drawn frame is, from 0 up to 1: a thing drawn by hand between its place a tick ago
 * and its place now by this share glides. 1 outside a draw.
 */
export const stepShare = (): number => context().share
