import { bindParts } from './parts.ts'
import { clamp } from '../maths/numbers.ts'
import type { World } from 'koota'
import { type Command, type Context, type Inputs, context, reset } from '../context/context.ts'
import { startingPlayers } from './players.ts'
import { type GameStore, storeOf, withStore } from './store.ts'
import { type Systems, runGroup } from './systems.ts'

export type { Command, Inputs, PlayerInput } from '../context/context.ts'
export type Player = { id: number }
export type State<GameState> = {
  tick: number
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
export type Game<GameState> = {
  /** Refuse checkpoints that would resume at a bad moment. */
  canAutosave?(state: State<GameState>): boolean
  /**
   * The game's state at the start: what it returns goes in the store (`state.game`). `world` is the game's ECS world,
   * empty, for a game that starts with entities in it.
   */
  init(start: Start, world: World): GameState
  /** May change the state and return it. Runs in plain Node: no drawing, no clock, no `Math.random`. */
  update(state: State<GameState>, inputs: Inputs): State<GameState>
  holds?(state: State<GameState>, player: number): boolean
  command?(state: State<GameState>, command: Command, player: number): void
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
  /** What a finished run hands to the next run's init. */
  plus?(state: State<GameState>): unknown
  /** Bring progress from a lost run into its checkpoint. Modify it in place or return the updated state. */
  retry?(checkpoint: State<GameState>, lost: State<GameState>): State<GameState> | void
}

/** Puts the running game's world on `state`, out of its JSON, and gives `state` back. */
function withWorld<StateObject extends object>(
  state: StateObject,
  world: World = context().world,
): StateObject & { readonly world: World } {
  Object.defineProperty(state, 'world', { value: world, enumerable: false, configurable: true, writable: false })
  return state as StateObject & { readonly world: World }
}

/** Puts the running game's world and store back on a state made from plain JSON (a load, a copy) and gives it back. */
export function attach<GameState>(state: Omit<State<GameState>, 'world' | 'store'>): State<GameState> {
  bindParts(state)
  return withStore(withWorld(state), storeOf()) as unknown as State<GameState>
}

const noInputs: Inputs = []

export function newState<GameState>(game: Game<GameState>, given: Start): State<GameState> {
  reset()
  const start = startingPlayers(given)
  const state = attach<GameState>({
    tick: 0,
    seed: start.seed | 0,
    players: start.here?.map((id) => ({ id })) ?? Array.from({ length: start.players }, (_, id) => ({ id })),
    ...(start.here ? { places: start.players } : {}),
    outcome: null,
    physics: null,
    game: game.init(start, context().world),
  })
  // A new game, a replay and the next episode all begin here; a load restores what the start group made instead.
  runGroup(game.systems, 'start', state, noInputs)
  return state
}

/**
 * Runs the game's `reload` group once, with no inputs, after a changed content file was taken (`takeReloaded`).
 * The shell calls it between two steps, never inside one. A game with no `reload` group does nothing more.
 */
export function runReload<GameState>(game: Game<GameState>, state: State<GameState>): void {
  runGroup(game.systems, 'reload', state, noInputs)
}

export const win = (state: State<unknown>): void => {
  state.outcome ??= 'win'
}
export const lose = (state: State<unknown>): void => {
  state.outcome ??= 'lose'
}

/**
 * Used by `step`: makes `inputs` the ones the game's functions read, keeps the last for `wasPressed`, and counts the
 * ticks since each press went down for `takePress` (Game Loop: read once a tick, from the recorded inputs alone).
 */
export function setInputs(inputs: Inputs, held?: readonly boolean[]): void {
  const own = context()
  own.before = own.now
  own.now = inputs
  own.seenBefore = own.seen
  let seen = inputs
  if (held || own.masked.length) {
    const masked: string[][] = []
    for (const [player, input] of inputs.entries()) {
      if (!input) continue
      const hidden = held?.[player]
        ? input.down
        : (own.masked[player]?.filter((action) => input.down.includes(action)) ?? [])
      if (hidden.length) {
        while (masked.length < player) masked.push([])
        masked.push(hidden)
      }
      if (!held?.[player] && !hidden.length) continue
      if (seen === inputs) seen = inputs.slice()
      seen[player] = held?.[player]
        ? { ...input, down: [], sticks: {} }
        : { ...input, down: input.down.filter((action) => !hidden.includes(action)) }
    }
    own.masked = masked
  }
  own.seen = seen
  own.presses = seen.map((input, player) => {
    if (held?.[player] || !input || input.away || input.turned) return {}
    const kept: Context['presses'][number] = {}
    for (const [action, press] of Object.entries(own.presses[player] ?? {}))
      kept[action] = { ...press, age: press.age + 1 }
    const before = own.seenBefore[player]?.down ?? []
    for (const action of input.down) if (!before.includes(action)) kept[action] = { age: 0, taken: false }
    return kept
  })
}

// Input lives in the context, not the state, so `update` reads it with plain calls like `isDown('left')`.
export const isDown = (action: string, player = 0): boolean => context().seen[player]?.down.includes(action) ?? false
/** True for the one tick where the action went down. */
export const wasPressed = (action: string, player = 0): boolean =>
  isDown(action, player) && !(context().seenBefore[player]?.down.includes(action) ?? false)
/**
 * True once per press: on the tick it is asked, when the press went down this tick, or within the action's early time
 * (`early` on the player's input, in ticks) and no earlier call took it. A game asks it where it can act, so a jump
 * pressed a little before the player lands still happens when they land. `wasPressed` is unchanged by it.
 */
export function takePress(action: string, player = 0): boolean {
  const own = context()
  const press = own.presses[player]?.[action]
  const early = own.seen[player]?.early?.[action] ?? 0
  if (!press || press.taken || press.age > early) return false
  press.taken = true
  return true
}
/** The ticks `action` has been down: 0 while up and on the tick it went down, then 1 more each tick it stays down. */
export const heldTicks = (action: string, player = 0): number =>
  isDown(action, player) ? (context().presses[player]?.[action]?.age ?? 0) : 0
export const stick = (action: string, player = 0): [number, number] => context().seen[player]?.sticks[action] ?? [0, 0]

/**
 * Marks this step as a checkpoint: the player has reached something worth keeping (a star collected, a door passed).
 * A game's `update` or a system calls it; the shell autosaves at the end of the step. Many calls in one step are one
 * mark. It sets a mark in the running game's context, never in the state, so hashes and replays do not change.
 */
export function checkpoint(): void {
  context().checkpoint = true
}

/**
 * Asks that the step after this one run at `speed`, a share of the game's speed from 0.01 to 1: a slow moment. A game's
 * `update` or a system calls it on every tick the moment lasts. Like `checkpoint()` it is a mark in the running game's
 * context, never in the state, so hashes and replays do not change; the slowest asked in a step wins.
 */
export function slowMotion(speed: number): void {
  const own = context()
  own.slowMotion = Math.min(own.slowMotion, clamp(speed, 0.01, 1))
}

/** The slowest speed `slowMotion()` asked for since this was last called, or 1, and clears it. The shell asks it. */
export function takeSlowMotion(own: Context = context()): number {
  const asked = own.slowMotion
  own.slowMotion = 1
  return asked
}

/** True once after a step that called `checkpoint()`, and clears the mark. The shell's play session asks it. */
export function takeCheckpoint(own: Context = context()): boolean {
  const marked = own.checkpoint
  own.checkpoint = false
  return marked
}
