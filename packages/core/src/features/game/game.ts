import type { World } from 'koota'
import { type Inputs, context, reset } from '../context/context.ts'
import { type GameStore, storeOf, withStore } from './store.ts'
import { type Systems, runGroup } from './systems.ts'

export type { Inputs, PlayerInput } from '../context/context.ts'
export type Player = { id: number }
export type State<GameState> = {
  tick: number
  seed: number
  players: Player[]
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
  players: number
  seed: number
  /** The episode being played, for a game in episodes (its id in the episodes file). */
  episode?: string
  /** What the episode before this one handed on (its `carry`), moved forward to this version; undefined if nothing. */
  carried?: unknown
}
export type Game<GameState> = {
  /**
   * The game's state at the start: what it returns goes in the store (`state.game`). `world` is the game's ECS world,
   * empty, for a game that starts with entities in it.
   */
  init(start: Start, world: World): GameState
  /** May change the state and return it. Runs in plain Node: no drawing, no clock, no `Math.random`. */
  update(state: State<GameState>, inputs: Inputs): State<GameState>
  draw?(state: State<GameState>): void
  /**
   * The game's systems, in groups the framework runs (`start`, then each tick `input`, `update` and `late`, and `draw`
   * each frame). Make each entry with `set`. `update` above runs after the `update` group.
   */
  systems?: Systems<GameState>
  /** The game's own version, 1 when not set. Raise it when what a save holds changes, with `addVersionStep`. */
  version?: number
  /** What a won episode hands to the next one: the choices that carry over. The next episode's `init` gets it. */
  carry?(state: State<GameState>): unknown
}

/** Puts the running game's world on `state`, out of its JSON, and gives `state` back. */
export function withWorld<StateObject extends object>(
  state: StateObject,
  world: World = context().world,
): StateObject & { readonly world: World } {
  Object.defineProperty(state, 'world', { value: world, enumerable: false, configurable: true, writable: false })
  return state as StateObject & { readonly world: World }
}

/** Puts the running game's world and store back on a state made from plain JSON (a load, a copy) and gives it back. */
export function attach<GameState>(state: Omit<State<GameState>, 'world' | 'store'>): State<GameState> {
  return withStore(withWorld(state), storeOf()) as unknown as State<GameState>
}

const noInputs: Inputs = []

export function newState<GameState>(game: Game<GameState>, start: Start): State<GameState> {
  reset()
  const state = attach<GameState>({
    tick: 0,
    seed: start.seed | 0,
    players: Array.from({ length: start.players }, (_, id) => ({ id })),
    outcome: null,
    physics: null,
    game: game.init(start, context().world),
  })
  // A new game, a replay and the next episode all begin here; a load restores what the start group made instead.
  runGroup(game.systems, 'start', state, noInputs)
  return state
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
