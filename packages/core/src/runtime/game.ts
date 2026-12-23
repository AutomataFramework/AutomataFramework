import type { Start, State } from '../world/types.ts'
import { bindParts, registerPart, runParts } from './parts.ts'
import { clamp } from '../numbers/numbers.ts'
import type { World } from 'koota'
import { type Command, type Context, type Inputs, context, partOf, reset } from '../world/context.ts'
import { startingPlayers } from '../simulation/input.ts'
import { storeOf, withStore } from '../world/store.ts'
import { runGroup, synchronous } from '../schedule/system-groups.ts'
import { gameBuilder } from './definition.ts'
import type { GameDefinition } from '../engine/definition.ts'
import { renderFrame } from '../simulation/renderer.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'
import type { EnginePlan, Renderer, Systems } from '../engine/types.ts'
import { initialState, makeRun, runOf } from '../simulation/run.ts'
import { makePlan, group, planOf } from '../engine/plan.ts'
import { snapshotOf } from '../content-set/snapshot.ts'

export type { Command, Inputs, PlayerInput } from '../world/context.ts'
export type { Player, Start, State } from '../world/types.ts'
const planKey = Symbol('definition plan')
const adapters = Symbol('game definitions')
export type Playable<GameState> =
  Game<GameState> | (GameDefinition<GameState> & { init?: never; draw?(state: State<GameState>): void })

export type Game<GameState> = {
  readonly [planKey]?: EnginePlan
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

/** Keep the synchronous game ports usable while the shell, rollback and plays move to plans. */
export function gameFromPlan<GameState>(
  definition: GameDefinition<GameState>,
  plan: EnginePlan = gameBuilder(definition).prepare().plan,
  renderer?: Renderer,
): Game<GameState> {
  const active = (state: State<GameState>) => gameRun(game, state)
  const game: Game<GameState> = {
    [planKey]: plan,
    version: plan.version,
    init: () => ({}) as GameState,
    update: (state) => state,
    ...(definition.systems && { systems: definition.systems }),
    ...(renderer && {
      draw(state) {
        renderFrame(active(state).simulation, renderer, 0, 1, false)
      },
    }),
    ...(definition.command && {
      command(state, command, player) {
        definition.command!(active(state).simulation, command, player)
      },
    }),
    ...(definition.holds && { holds: (state, player) => definition.holds!(active(state).view, player) }),
    ...(definition.canAutosave && { canAutosave: (state) => definition.canAutosave!(active(state).view) }),
    ...(definition.carry && { carry: (state) => definition.carry!(active(state).view) }),
    ...(definition.plus && { plus: (state) => definition.plus!(active(state).view) }),
    ...(definition.retry && {
      retry(restored, lost) {
        definition.retry!(restored.game, lost.game as DeepReadonly<GameState>)
      },
    }),
  }
  return game
}

export function playable<GameState>(source: Playable<GameState>): Game<GameState> {
  if (source.init) return source
  const games = partOf(adapters, () => new WeakMap<GameDefinition<GameState>, Game<GameState>>())
  let game = games.get(source)
  if (!game) {
    const { plan } = gameBuilder(source).prepare()
    game = gameFromPlan(source, plan)
    if (source.draw) game.draw = source.draw
    games.set(source, game)
  }
  return game
}

export function newState<GameState>(source: Game<GameState>, given: Start): State<GameState>
export function newState<GameState>(source: Playable<GameState>, given: Start): State<GameState>
export function newState<GameState>(source: Playable<GameState>, given: Start): State<GameState> {
  const game = playable(source)
  reset()
  const start = startingPlayers(given)
  const initial = initialState(start, game.init(start, context().world))
  if (game[planKey]) bindParts(initial)
  const state = game[planKey] ? (withWorld(initial) as State<GameState>) : attach<GameState>(initial)
  const run = gameRun(game, state)
  run.start(start)
  return state
}

/**
 * Runs the game's `reload` group once, with no inputs, after a changed content file was taken (`takeReloaded`).
 * The shell calls it between two steps, never inside one. A game with no `reload` group does nothing more.
 */
export function runReload<GameState>(source: Playable<GameState>, state: State<GameState>): void {
  const game = playable(source)
  if (!game.systems?.reload) return
  runGroup(game.systems, 'reload', state, [], gameRun(game, state).simulation)
}

export const win = (state: Pick<State<unknown>, 'outcome'>): void => {
  state.outcome ??= 'win'
}
export const lose = (state: Pick<State<unknown>, 'outcome'>): void => {
  state.outcome ??= 'lose'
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

const legacyKey = Symbol('running game')

// An old game may return a new state each tick. Loads also enter through step without calling newState.
export function gameRun<GameState>(game: Game<GameState>, state: State<GameState>) {
  const own = context()
  type Active = { game: Game<GameState>; run: ReturnType<typeof runOf<GameState>> }
  const active = own.parts.get(legacyKey) as Active | undefined
  if (active?.game === game && (!game[planKey] || active.run.state === state)) {
    active.run.replace(state)
    return active.run
  }
  active?.run.detach()
  function update() {
    const before = run.state as State<GameState>
    const { seen } = own
    runGroup(game.systems, 'input', before, seen, simulation)
    runGroup(game.systems, 'update', before, seen, simulation)
    const next = game.update(before, seen)
    let returned = before
    if (next !== before) {
      synchronous(next, 'game.update')
      returned = Object.hasOwn(next, 'store') ? next : attach(next)
      run.replace(returned)
    }
    runParts(returned, 'step')
    runGroup(game.systems, 'late', returned, seen, simulation)
  }
  const plan =
    game[planKey] ??
    makePlan([], {
      systems: [
        {
          onStart: [() => runGroup(game.systems, 'start', run.state as State<GameState>, [], simulation)],
          onTick: [group('game', [update])],
        },
      ],
      traits: [],
      keys: [],
      observers: [],
      versions: [],
      kinds: [],
    })
  const simulation = makeRun(plan, snapshotOf([], {}, 0), state, own)
  const run = runOf(simulation)
  own.parts.set(legacyKey, { game, run })
  if (game[planKey] && planOf(plan).keys.size) {
    registerPart<GameState>({
      save: run.saveShared,
      load: run.restoreShared,
      stop() {
        own.parts.delete(legacyKey)
        run.detach()
      },
    })
  }
  return run
}
