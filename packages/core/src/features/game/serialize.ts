import { type Entities, entitiesOf, snapshot } from '../world/snapshot.ts'
import type { State } from './game.ts'
import { parts } from './parts.ts'

/** A state as the hash, a save, `tools play` and `__automata.state()` see it. */
export type Serialized<G> = Omit<State<G>, 'world'> & { entities?: Entities }

/**
 * The one way a state becomes JSON. Each part first writes itself into the state (a physics world into `physics`).
 * The world joins as `entities` only when it has an entity, so a game with an empty world gives the very same text
 * (and hash) as before worlds existed.
 */
export function serialize<G>(state: State<G>): Serialized<G> {
  for (const part of parts()) part.save(state as State<unknown>)
  const world = (state as Partial<State<G>>).world
  if (world === undefined || entitiesOf(world).length === 0) return { ...state }
  return { ...state, entities: snapshot(world) }
}
