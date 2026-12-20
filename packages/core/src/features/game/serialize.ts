import { runParts } from './parts.ts'
import { context } from '../context/context.ts'
import { type Entities, entitiesOf, restore, snapshot } from '../world/snapshot.ts'
import { type State, attach } from './game.ts'

/** A state as the hash, a save, `tools play` and `__automata.state()` see it. */
export type Serialized<GameState> = Omit<State<GameState>, 'world' | 'store'> & { entities?: Entities }

/**
 * The one way a state becomes JSON. The world joins as `entities` only when it has an entity, so a game with an
 * empty world gives the very same text (and hash) as before worlds existed.
 */
export function serialize<GameState>(state: State<GameState>): Serialized<GameState> {
  runParts(state, 'save')
  const world = (state as Partial<State<GameState>>).world
  if (world === undefined || entitiesOf(world).length === 0) return { ...state }
  return { ...state, entities: snapshot(world) }
}

/**
 * The one way back from JSON (a load, a replay's jump): the running game's world takes `saved`'s things, and the world
 * and the store go back on the state. Presses, a checkpoint and a slow moment asked before it never count after it.
 * Fails, changing no thing, when `saved` has a kind of thing this game no longer has.
 */
export function restoreState<GameState>(
  saved: Serialized<GameState>,
): { ok: true; state: State<GameState> } | { ok: false; missing: string } {
  const { entities, ...rest } = saved
  const own = context()
  own.seen = []
  own.seenBefore = []
  own.masked = []
  own.presses = []
  own.pending.clear()
  delete own.recorded
  delete own.joined
  delete own.left
  own.checkpoint = false
  own.slowMotion = 1
  const back = restore(own.world, entities ?? [])
  if (!back.ok) return back
  const state = attach<GameState>(rest)
  runParts(state, 'load')
  return { ok: true, state }
}
