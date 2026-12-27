import { soundAction } from '../game-actions/actions.ts'
import type { Stage } from '../view/stage.ts'
import type { Manifest } from '../kinds/manifest.ts'
import type { Start, State } from '../world/types.ts'
import { request } from '../events/effects.ts'
import { clamp } from '../numbers/numbers.ts'
import type { World } from 'koota'
import type { NamedTrait } from '../world/traits.ts'
import {
  type Command,
  type Inputs,
  type SimulationHost,
  attachedHost,
  bindHost,
  hostOf,
  setWorldRules,
  createSimulationHost,
  emptyHost,
  type InsideHost,
} from '../world/host.ts'
import { startingPlayers } from '../input-frame/input.ts'
import { runGroup, synchronous } from '../schedule/system-groups.ts'
import { gameBuilder, group } from './definition.ts'
import type { GameDefinition } from '../engine/definition.ts'
import { Events } from '../engine/keys.ts'
import { renderFrame } from '../simulation/renderer.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'
import type { EnginePlan, Renderer, RendererOptions, Systems, Simulation, SimulationView } from '../engine/types.ts'
import { loadedIn } from '../content/load-game-content.ts'
import { createSimulation, initialState, makeRun, runOf, takeEffects } from '../simulation/run.ts'
import { makePlan, planOf } from '../engine/plan.ts'
import { snapshotOf } from '../content-set/snapshot.ts'

export type { Command, Inputs, PlayerInput } from '../world/host.ts'
export type { Player, Start, State } from '../world/types.ts'
/** The shell supplies progress only for live play. Captures show the newest tick. */
export type OpenStage = (
  options: Pick<RendererOptions, 'pipelines' | 'pipelineProgress' | 'quality'> & {
    manifest: Manifest
    pixelArt: boolean
    parent: HTMLElement
    canvas?: HTMLCanvasElement
    read(path: string): Promise<Blob>
  },
) => Promise<
  Stage & {
    draw<GameState>(game: Playable<GameState>, state: State<GameState>, tickProgress?: number): void
    timeUpdate(ms: number): void
  }
>
export const sampleTick = Symbol('sample tick')
const planKey = Symbol('definition plan')
const adapters = Symbol('game definitions')
/** Describes a game accepted by the runtime. */
export type Playable<GameState> =
  Game<GameState> | (GameDefinition<GameState> & { init?: never; draw?(state: State<GameState>): void })

/** Supplies callbacks and lifecycle hooks for a running game. */
export type Game<GameState> = {
  readonly [planKey]?: EnginePlan
  /** Refuse checkpoints that would resume at a bad moment. */
  canAutosave?(state: State<GameState>): boolean
  /** The traits and relations the game's entities use. Saves, replays and hashes keep exactly these. */
  traits?: readonly NamedTrait[]
  /** Return the initial `state.game` and populate the empty entity world if needed. */
  init(start: Start, world: World, host: SimulationHost): GameState
  /** May change the state and return it. Runs in plain Node: no drawing, no clock, no `Math.random`. */
  update(state: State<GameState>, inputs: Inputs, simulation: Simulation<GameState>): State<GameState>
  holds?(state: State<GameState>, player: number): boolean
  command?(state: State<GameState>, command: Command, player: number, simulation: Simulation<GameState>): void
  readonly [sampleTick]?: (simulation: Simulation<GameState>) => void
  draw?(state: State<GameState>, tickProgress?: number): void
  /** Use `set` for start, input, update, late and draw groups.
   * The game's update runs after the update group. */
  systems?: Systems<GameState>
  /** The game's own version, 1 when not set. Raise it when what a save holds changes, with plan version steps. */
  version?: number
  /** What a won episode hands to the next one: the choices that carry over. The next episode's `init` gets it. */
  carry?(state: State<GameState>): unknown
  /** What a finished run hands to the next run's init. */
  plus?(state: State<GameState>): unknown
  /** Bring progress from a lost run into its checkpoint. Modify it in place or return the updated state. */
  retry?(checkpoint: State<GameState>, lost: State<GameState>): State<GameState> | void
}
// One getter for all states, because V8 keeps an object with a getter of its own as a slow dictionary.
function readWorld(this: object) {
  return hostOf(this).world
}
/** Puts the running game's world on a state made from plain JSON (a start, a load, a copy) and gives it back. */
export function attach<GameState>(state: Omit<State<GameState>, 'world'>, own: SimulationHost): State<GameState> {
  bindHost(state, own)
  Object.defineProperty(state, 'world', { get: readWorld, enumerable: false, configurable: true })
  return state as State<GameState>
}
/**
 * Keep the synchronous game ports usable while the shell, rollback and plays move to plans.
 * @param definition - Game callbacks and configuration.
 * @param plan - Compiled engine plan.
 * @param renderer - Renderer for game draws.
 */
export function gameFromPlan<GameState>(
  definition: GameDefinition<GameState>,
  plan: EnginePlan = gameBuilder(definition).prepare().plan,
  renderer?: Renderer | (() => Renderer),
): Game<GameState> {
  const drawing = typeof renderer === 'function' ? renderer : () => renderer!
  const active = (state: State<GameState>) => gameRun(game, state)
  const game: Game<GameState> = {
    [planKey]: plan,
    version: plan.version,
    init: () => ({}) as GameState,
    update: (state) => state,
    ...(definition.systems && { systems: definition.systems }),
    ...(renderer && {
      [sampleTick]: (simulation) => drawing().beforeTick(simulation),
      draw(state, progress = 1) {
        renderFrame(active(state).simulation, drawing(), 0, progress, false)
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

export function playable<GameState>(source: Playable<GameState>, own: SimulationHost): Game<GameState> {
  if (source.init) return source
  const games =
    (own.parts.get(adapters) as WeakMap<GameDefinition<GameState>, Game<GameState>> | undefined) ??
    new WeakMap<GameDefinition<GameState>, Game<GameState>>()
  own.parts.set(adapters, games)
  let game = games.get(source)
  if (!game) {
    const { plan } = gameBuilder(source).prepare()
    game = gameFromPlan(source, plan)
    if (source.draw) game.draw = source.draw
    games.set(source, game)
  }
  return game
}

export function planForGame<GameState>(game: Game<GameState>, systems: Systems[] = []): EnginePlan {
  return (
    game[planKey] ??
    makePlan([], {
      systems,
      keys: [],
      traits: [...(game.traits ?? [])],
      observers: [],
      actions: [soundAction],
      subjects: [],
      versions: [],
      kinds: [],
    })
  )
}

/**
 * Creates the initial state for a game run.
 * @param source - Game to initialise.
 * @param given - Starting players and seed.
 * @param own - Host for the run.
 */
export function newState<GameState>(source: Game<GameState>, given: Start, own?: SimulationHost): State<GameState>
export function newState<GameState>(source: Playable<GameState>, given: Start, own?: SimulationHost): State<GameState>
export function newState<GameState>(
  source: Playable<GameState>,
  given: Start,
  own = createSimulationHost(),
): State<GameState> {
  const game = playable(source, own)
  emptyHost(own)
  const start = startingPlayers(given)
  if (!game[planKey]) setWorldRules(own, planForGame(game))
  // Koota allows 16 worlds at once, so a game that never names its world gets one only when it reads it.
  const initial = initialState(
    start,
    game[planKey]
      ? ({} as GameState)
      : game.init(
          start,
          game.init.length < 2 ? new Proxy({} as World, { get: (_, key) => Reflect.get(own.world, key) }) : own.world,
          own,
        ),
  )
  const state = attach<GameState>(initial, own)
  if (game[planKey]) {
    startRun(game, state, own, start)
    return state
  }
  const run = gameRun(game, state)
  run.forget()
  run.start(start)
  return state
}
/**
 * Between ticks, invalidate cached content for the ids from `takeReloaded`, trigger `Events.contentReloaded`
 * and run the reload group once without input.
 * @param source - Game receiving the reload.
 * @param state - Current run state.
 * @param ids - Changed resource IDs.
 */
export function runReload<GameState>(
  source: Playable<GameState>,
  state: State<GameState>,
  ids: readonly string[],
): void {
  const game = playable(source, hostOf(state))
  const run = gameRun(game, state)
  run.contentChanged(ids)
  if (game.systems?.reload) runGroup(game.systems, 'reload', state, [], run.simulation)
}

function end(simulation: Simulation, outcome: 'win' | 'lose') {
  const { state } = simulation
  if (state.outcome) return
  state.outcome = outcome
  simulation.trigger(Events.outcomeSet, { outcome })
}
/** End the run with a win if no outcome has been set.
 * @param simulation - Game to finish.
 * @example `win(simulation)`
 */
export const win = (simulation: Simulation): void => end(simulation, 'win')
/** End the run with a loss if the outcome is still open.
 * @param simulation - Game to finish.
 * @example `lose(simulation)` */
export const lose = (simulation: Simulation): void => end(simulation, 'lose')
type InputSource = Simulation | SimulationView
/** Check whether a player holds an action on this tick.
 * @param simulation - Running game or read-only view.
 * @param action - Action id in the controls file.
 * @param player - Zero-based player number, defaulting to zero.
 * @example `isDown(simulation, 'right')`
 */
export const isDown = (simulation: InputSource, action: string, player = 0) => simulation.input.isDown(action, player)
/** Check whether a player pressed an action this tick, even if takePress already consumed it.
 * @param simulation - Running game or view.
 * @param action - Action id.
 * @param player - Zero-based player number.
 * @example `wasPressed(simulation, 'jump')` */
export const wasPressed = (simulation: InputSource, action: string, player = 0) =>
  simulation.input.wasPressed(action, player)
/** Count how many ticks a player has held an action.
 * @param simulation - Running game or view.
 * @param action - Action id.
 * @param player - Zero-based player number.
 * @example `heldTicks(simulation, 'jump')` */
export const heldTicks = (simulation: InputSource, action: string, player = 0) =>
  simulation.input.heldTicks(action, player)
/** Read the horizontal and vertical values of a two-axis action.
 * @param simulation - Running game or view.
 * @param action - Action id.
 * @param player - Zero-based player number.
 * @example `stick(simulation, 'move')` */
export const stick = (simulation: InputSource, action: string, player = 0) => simulation.input.stick(action, player)
/** Consume a press once, including one buffered within the action's early window.
 * @param simulation - Running game.
 * @param action - Action id.
 * @param player - Zero-based player number.
 * @example `takePress(simulation, 'jump')` */
export function takePress(simulation: Simulation, action: string, player = 0): boolean {
  const { own } = runOf(simulation)
  const press = own.presses[player]?.[action]
  const early = own.seen[player]?.early?.[action] ?? 0
  if (!press || press.taken || press.age > early) return false
  press.taken = true
  return true
}

const checkpoints = request<boolean>('checkpoint', 1)
const speeds = request<number>('slow motion', {
  add(items, speed) {
    items[0] = Math.min(items[0] ?? 1, speed)
  },
})
/** Ask the host to save a checkpoint after this tick.
 * @param simulation - Game to save.
 * @example `checkpoint(simulation)` */
export function checkpoint(simulation: Simulation): void {
  simulation.emit(checkpoints, true)
}

/**
 * Requests a simulation speed between one percent and full speed.
 * @param simulation - Simulation that owns the state.
 * @param speed - Fraction of normal speed.
 */
export function slowMotion(simulation: Simulation, speed: number): void {
  simulation.emit(speeds, clamp(speed, 0.01, 1))
}

/**
 * Consumes a pending speed request or returns normal speed.
 * @param simulation - Simulation holding the speed request.
 */
export function takeSlowMotion(simulation: Simulation | undefined): number {
  return simulation ? (takeEffects(simulation, speeds)[0] ?? 1) : 1
}

/**
 * Consumes a pending checkpoint request.
 * @param simulation - Simulation to check.
 */
export function takeCheckpoint(simulation: Simulation | undefined): boolean {
  return !!simulation && takeEffects(simulation, checkpoints).length > 0
}
type Running<GameState> = { game: Game<GameState>; run: ReturnType<typeof runOf<GameState>> }
// An old game may return a new state each tick. Loads also enter through step without calling newState.
export function gameRun<GameState>(game: Game<GameState>, state: State<GameState>, own = hostOf(state)) {
  const running = (own as InsideHost).running as Running<GameState> | undefined
  if (running?.game !== game || (game[planKey] && running.run.state !== state)) return startRun(game, state, own)
  running.run.state = state
  return running.run
}
/** Apart from `gameRun`, where these closures would cost an allocation on every tick. */
function startRun<GameState>(game: Game<GameState>, state: State<GameState>, own: SimulationHost, start?: Start) {
  const fields = own as InsideHost
  ;(fields.running as Running<GameState> | undefined)?.run.detach()
  fields.stopShared = undefined
  function update() {
    const before = run.state as State<GameState>
    const { seen } = own
    runGroup(game.systems, 'input', before, seen, simulation)
    runGroup(game.systems, 'update', before, seen, simulation)
    const next = game.update(before, seen, simulation)
    let returned = before
    if (next !== before) {
      synchronous(next, 'game.update')
      returned = attachedHost(next) ? next : attach(next, own)
      run.state = returned
    }
    runGroup(game.systems, 'late', returned, seen, simulation)
  }
  const plan = planForGame(game, [
    {
      onStart: [() => runGroup(game.systems, 'start', run.state as State<GameState>, [], simulation)],
      onTick: [group('game', [update])],
    },
  ])
  const content = loadedIn(own)?.current ?? snapshotOf([], {}, 0)
  const simulation = start ? createSimulation(plan, content, start, { state, own }) : makeRun(plan, content, state, own)
  const run = runOf(simulation)
  fields.running = { game, run } satisfies Running<GameState>
  if (game[planKey] && planOf(plan).keys.size) {
    fields.stopShared = () => {
      fields.stopShared = undefined
      fields.running = undefined
      run.detach()
    }
  }
  return run
}
/** The run whose shared things a save of this host holds, if its game shares any. */
export function sharingRun(own: SimulationHost) {
  const { stopShared, running } = own as InsideHost
  return stopShared && (running as Running<unknown>).run
}
