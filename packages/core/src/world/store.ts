import { type MapStore, map } from 'nanostores'
import { type SimulationHost } from './host.ts'

/**
 * A game's own state that is not things (the score, a timer, the phase): one Nano Stores `map` per running game.
 * `state.store.setKey('score', state.game.score + 1)` writes it, and every listener (the HUD) hears the change.
 */
export type GameStore<GameState> = unknown extends GameState
  ? // `State<unknown>`, any game's state, holds any game's store.
    // oxlint-disable-next-line no-explicit-any -- a store's value is read and written both ways, so only `any` holds every game's
    MapStore<any>
  : MapStore<GameState extends object ? GameState : Record<string, never>>

export const storeOf = (own: SimulationHost): MapStore<Record<string, unknown>> =>
  (own.store ??= map<Record<string, unknown>>({}))

/**
 * Puts `store` on `state` out of its JSON, as `withWorld` does for the world, and makes `state.game` read it (Facade):
 * reading stays `state.game.score`, and the hash, saves and `tools play` see the same plain JSON as before. The value
 * `state.game` holds now becomes the store's value. Assigning `state.game` sets the store.
 */
export function withStore<StateObject extends { game: unknown }>(
  state: StateObject,
  store: MapStore<Record<string, unknown>>,
): StateObject & { readonly store: MapStore<Record<string, unknown>> } {
  // An own data property, from `init` or a game's `{ ...state }` copy; a getter already on the store reads it as is.
  store.set(state.game as Record<string, unknown>)
  // Redefining the property keeps its place among the keys, so a save's text keeps its order.
  Object.defineProperty(state, 'game', {
    get: () => store.get(),
    set: (value: unknown) => {
      store.set(value as Record<string, unknown>)
    },
    enumerable: true,
    configurable: true,
  })
  Object.defineProperty(state, 'store', { value: store, enumerable: false, configurable: true, writable: false })
  return state as StateObject & { readonly store: MapStore<Record<string, unknown>> }
}
