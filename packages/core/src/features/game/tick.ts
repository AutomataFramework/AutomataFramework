import { context } from '../context/context.ts'
import { type Game, type Inputs, type State, setInputs, withWorld } from './game.ts'
import { parts, runInterlude } from './parts.ts'

/**
 * Runs `update` once with `inputs` as the ones `isDown` reads, then each part's `step` (Update Method). While a
 * cutscene holds the game, the cutscene takes the tick instead: neither `update` nor any part runs. The browser calls
 * this 60 times a second.
 */
export function step<G>(game: Game<G>, state: State<G>, inputs: Inputs): State<G> {
  setInputs(inputs)
  if (state.outcome !== null) return state
  if (runInterlude(state as State<unknown>)) return state
  const next = game.update(state, inputs)
  // A game that returns a copy (`{ ...state }`) drops the world, which is kept out of the JSON; put it back.
  const kept = Object.hasOwn(next, 'world') ? next : withWorld(next, context().world)
  for (const part of parts()) part.step(kept as State<unknown>)
  kept.tick += 1
  return kept
}
