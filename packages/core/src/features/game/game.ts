import type { World } from 'koota'
import { type Inputs, context, reset } from '../context/context.ts'
import { clearParts } from './parts.ts'

export type { Inputs, PlayerInput } from '../context/context.ts'
export type Player = { id: number }
export type State<G> = {
  tick: number
  seed: number
  players: Player[]
  outcome: null | 'win' | 'lose'
  /** The named place for the physics world's saved form (slice 3). Always null in 1a. */
  physics: unknown
  /** The cutscene playing, set only once a game has played one: `null` after it ends. */
  cutscene?: { id: string; tick: number; endsAt: number } | null
  /** Where a 3D game's camera turns (`camera` in core): set only by a game that has one. */
  camera?: Camera
  /** The line telling the player what to do next, set only by a game that has one. */
  objective?: string
  game: G
  /**
   * The game's ECS world (Koota), for games with many things of a kind. It is not part of the state's JSON: the hash
   * and saves see it only through `snapshot`. It belongs to the running game, so `newState` empties it.
   */
  readonly world: World
}
export type Start = {
  players: number
  seed: number
  /** The episode being played, for a game in episodes (its id in the episodes file). */
  episode?: string
  /** What the episode before this one handed on (its `carry`), moved forward to this version; undefined if nothing. */
  carried?: unknown
}
/**
 * A 3D camera's turn, which `update` changes and movement follows, so it replays. Where the view really is (blends,
 * damping, the spring arm) is worked out in `draw` from this and is never part of the state.
 */
export type Camera = { mode: 'shoulder' | 'orbit' | 'fixed'; yaw: number; pitch: number; zoom: number; area: string }
export type Game<G> = {
  /** `world` is the game's ECS world, empty, for a game that starts with entities in it. */
  init(start: Start, world: World): G
  /** May change the state and return it. Runs in plain Node: no drawing, no clock, no `Math.random`. */
  update(state: State<G>, inputs: Inputs): State<G>
  draw?(state: State<G>): void
  /** The game's own version, 1 when not set. Raise it when what a save holds changes, with `addVersionStep`. */
  version?: number
  /** What a won episode hands to the next one: the choices that carry over. The next episode's `init` gets it. */
  carry?(state: State<G>): unknown
}

/** Puts the running game's world on `state`, out of its JSON, and gives `state` back. */
export function withWorld<S extends object>(state: S, world: World = context().world): S & { readonly world: World } {
  Object.defineProperty(state, 'world', { value: world, enumerable: false, configurable: true, writable: false })
  return state as S & { readonly world: World }
}

export function newState<G>(game: Game<G>, start: Start): State<G> {
  reset()
  clearParts()
  const world = context().world
  return withWorld(
    {
      tick: 0,
      seed: start.seed | 0,
      players: Array.from({ length: start.players }, (_, id) => ({ id })),
      outcome: null,
      physics: null,
      game: game.init(start, world),
    },
    world,
  )
}

export const win = (state: State<unknown>): void => {
  state.outcome ??= 'win'
}
export const lose = (state: State<unknown>): void => {
  state.outcome ??= 'lose'
}

/** Used by `step`: makes `inputs` the ones the game's functions read, and keeps the last for `wasPressed`. */
export function setInputs(inputs: Inputs): void {
  const own = context()
  own.before = own.now
  own.now = inputs
}

// Input lives in the context, not the state, so `update` reads it with plain calls like `isDown('left')`.
export const isDown = (action: string, player = 0): boolean => context().now[player]?.down.includes(action) ?? false
/** True for the one tick where the action went down. */
export const wasPressed = (action: string, player = 0): boolean =>
  isDown(action, player) && !(context().before[player]?.down.includes(action) ?? false)
export const stick = (action: string, player = 0): [number, number] => context().now[player]?.sticks[action] ?? [0, 0]
