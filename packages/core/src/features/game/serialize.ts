import { type Entities, entitiesOf, snapshot } from '../world/snapshot.ts'
import type { State } from './game.ts'

/** A state as the hash, a save, `tools play` and `__automata.state()` see it. */
export type Serialized<GameState> = Omit<State<GameState>, 'world' | 'store'> & { entities?: Entities }

/**
 * The one way a state becomes JSON. The world joins as `entities` only when it has an entity, so a game with an
 * empty world gives the very same text (and hash) as before worlds existed.
 */
export function serialize<GameState>(state: State<GameState>): Serialized<GameState> {
  const world = (state as Partial<State<GameState>>).world
  if (world === undefined || entitiesOf(world).length === 0) return { ...state }
  return { ...state, entities: snapshot(world) }
}
