import type { World } from 'koota'
import type { GameStore } from './store.ts'

export type Player = { id: number }
export type State<GameState> = {
  tick: number
  pace?: { frozenTicks: number; frozenUntil?: number }
  seed: number
  players: Player[]
  /** Total places while some are away. When all are here, players.length already says it. */
  places?: number
  outcome: null | 'win' | 'lose'
  /** The named place for the physics world's saved form (slice 3). Always null in 1a. */
  physics: unknown
  /**
   * The game's own state that is not things: the score, a timer, the phase. It reads the store (`state.store`), so
   * write through the store, `state.store.setKey('score', state.game.score + 1)`, and listeners such as the HUD hear
   * it. Do not keep `state.game` in a variable across a `setKey`: `setKey` puts a new object in the store.
   */
  game: GameState
  /**
   * The game's ECS world (Koota): its things, anything there can be many of or that is drawn. It is not part of the
   * state's JSON: the hash and saves see it only through `snapshot`. It belongs to the running game, so `newState`
   * empties it.
   */
  readonly world: World
  /** The Nano Stores map `state.game` reads. Not part of the state's JSON; a save holds its value as `game`. */
  readonly store: GameStore<GameState>
}
export type Start = {
  owned?: readonly string[]
  players: number
  /** Ids of the players here at the start. Omit when every place is taken. */
  here?: number[]
  seed: number
  /** The episode being played, for a game in episodes (its id in the episodes file). */
  episode?: string
  /** What the episode before this one handed on (its `carry`), moved forward to this version; undefined if nothing. */
  carried?: unknown
  /** New Game+ starts at cycle 1 with what the previous run kept. */
  plus?: { cycle: number; kept: unknown }
}
