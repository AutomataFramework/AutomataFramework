import type { World } from 'koota'

import type { Pace } from '../numbers/timers.ts'
/** Keep this in state.game. A save needs only these three plain tables. */
export type RuleMemory = {
  qualities: Record<string, number | boolean>
  items: Record<string, number>
  fired: Record<string, number>
}

/** Identifies a player by number. */
export type Player = { id: number }
/** Holds the tick, random seed, players and game data of a run. */
export type State<GameState> = {
  tick: number
  pace?: Pace
  seed: number
  players: Player[]
  /** Total places while some are away. When all are here, players.length already says it. */
  places?: number
  outcome: null | 'win' | 'lose'
  /** The named place for the physics world's saved form (slice 3). Always null in 1a. */
  physics: unknown
  /** The game's own state that is not things: the score, a timer, the phase. Change it in place. The HUD reads it each frame. */
  game: GameState
  /**
   * The game's ECS world (Koota): its things, anything there can be many of or that is drawn. It is not part of the
   * state's JSON: the hash and saves see it only through `snapshot`. It belongs to the running game, so `newState`
   * empties it.
   */
  readonly world: World
}
/** Specifies initial ownership, player seats and run settings. */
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
