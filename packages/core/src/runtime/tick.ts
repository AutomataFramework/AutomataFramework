import type { Simulation, Renderer } from '../engine/types.ts'
import { runOf } from '../simulation/run.ts'
import { renderFrame } from '../simulation/renderer.ts'
import { frozen } from '../numbers/timers.ts'
import { setInputs, runInputCommands } from '../input-frame/input.ts'
import { type Command, type SimulationHost, type InsideHost, hostOf } from '../world/host.ts'
import { type Game, type Inputs, type State, type Playable, playable, gameRun, sampleTick, sharingRun } from './game.ts'
import { updatePlayers } from './players.ts'
import { checking } from '../lib/development.ts'
import { beforeTick, recordChanges as record } from '../schedule/changes.ts'
import { runGroup, synchronous } from '../schedule/system-groups.ts'

/**
 * Apply a held local menu press immediately, keeping its values for the next recorded tick.
 * @param game - Game handling the commands.
 * @param state - Current run state.
 * @param player - Player issuing commands.
 * @param commands - Commands to execute immediately.
 */
export function runCommandsNow<GameState>(
  game: Game<GameState>,
  state: State<GameState>,
  player: number,
  commands: readonly Command[],
): void {
  if (!commands.length || !game.command || state.outcome || !state.players.some(({ id }) => id === player)) return
  const { pending } = hostOf(state)
  const kept = pending.get(player) ?? []
  for (const command of commands) {
    if (state.outcome) break
    kept.push(structuredClone(command))
    if (!frozen(state)) {
      const run = gameRun(game, state)
      run.observe(() => game.command!(state, command, player, run.simulation))
    }
  }
  pending.set(player, kept)
}

/**
 * Merges pending run commands into player inputs.
 * @param inputs - Inputs for the tick.
 * @param own - Host holding queued commands.
 */
export function withRunCommands(inputs: Inputs, own: SimulationHost): Inputs {
  if (!own.pending.size) return inputs
  const result = inputs.slice()
  const counts: number[] = []
  for (const [player, commands] of own.pending) {
    while (result.length <= player) result.push({ down: [], sticks: {} })
    const input = result[player]!
    result[player] = { ...input, commands: [...commands, ...(input.commands ?? [])] }
    counts[player] = commands.length
  }
  own.pending.clear()
  own.recorded = { inputs: result, counts }
  return result
}

/** Kept out of `step`, where a closure would cost an allocation on every tick. */
function compareGame<GameState>(game: Game<GameState>, state: State<GameState>, own: SimulationHost) {
  return beforeTick(own, state, (now) => gameRun(game, now as State<GameState>, own).savedGame())
}
/**
 * Run input, update, the game's update and late at 60 ticks per second until the game has an outcome.
 * `isDown` reads this tick's inputs.
 * @param simulation - Simulation to advance.
 * @param inputs - Inputs for this tick.
 * @param game - Game callbacks.
 * @param state - Current run state.
 */
export function step<GameState>(simulation: Simulation<GameState>, inputs: Inputs): void
export function step<GameState>(game: Playable<GameState>, state: State<GameState>, inputs: Inputs): State<GameState>
export function step<GameState>(
  source: Playable<GameState> | Simulation<GameState>,
  given: State<GameState> | Inputs,
  inputs: Inputs = [],
): State<GameState> | void {
  if ('plan' in source) {
    if (source.state.outcome !== null) return
    const run = runOf(source)
    const compare = checking ? beforeTick(run.own, source.state, run.savedGame) : undefined
    if (compare === false) return
    run.takeShown()
    try {
      if (!run.readInputs(given as Inputs)) return
      if (source.state.outcome !== null) return
      updatePlayers(source.state, run.own.seen, run.own)
      run.tick()
    } finally {
      compare?.(source.state)
    }
    return
  }
  const state = given as State<GameState>
  const own = hostOf(state)
  const game = source.init ? source : playable(source, own)
  let after = state
  const compare = checking ? compareGame(game, state, own) : undefined
  if (compare === false) return state
  try {
    let held: boolean[] | undefined
    if (game.holds) {
      for (const { id } of state.players) if (game.holds(state, id)) (held ??= [])[id] = true
    }
    const run = gameRun(game, state, own)
    if (checking) run.takeShown()
    if (!state.outcome && !run.correcting) game[sampleTick]?.(run.simulation)
    if (run.effects.size) run.beginTick()
    const { recorded } = own
    if (recorded) (own as InsideHost).recorded = undefined
    if (!setInputs(state, own, inputs, held)) return state
    const command = game.command
    if (!state.outcome && (command || own.frozenCommands.length || own.now.some((input) => input?.commands?.length))) {
      const skip = recorded?.inputs === inputs ? recorded.counts : undefined
      run.observe(() =>
        runInputCommands(state, own, command && ((item, player) => command(state, item, player, run.simulation)), skip),
      )
    }
    if (state.outcome !== null) return state
    updatePlayers(state, own.seen, own)
    run.tick()
    after = run.state as State<GameState>
    return after
  } finally {
    compare?.(after)
  }
}

/**
 * Starts recording changes for inspection.
 * @param source - Simulation or host to observe.
 * @param keep - Number of changes to retain.
 * @param fold - Whether to combine changes.
 */
export function recordChanges(source: Simulation | SimulationHost, keep = 20, fold = false) {
  return record('plan' in source && 'state' in source ? runOf(source).own : source, keep, fold)
}
/**
 * Draw the game before its draw group so the background stays underneath.
 * Drawing reads the last tick's inputs and stays out of the hash.
 * @param simulation - Simulation to draw.
 * @param renderer - Renderer for the current view.
 * @param milliseconds - Frame timing in milliseconds.
 * @param tickProgress - Fraction of the tick elapsed.
 * @param game - Game draw callbacks.
 * @param state - Current run state.
 */
export function drawFrame(
  simulation: Simulation,
  renderer: Renderer,
  milliseconds?: number,
  tickProgress?: number,
): void
export function drawFrame<GameState>(
  game: Playable<GameState>,
  state: State<GameState>,
  milliseconds?: number,
  tickProgress?: number,
): void
export function drawFrame<GameState>(
  source: Playable<GameState> | Simulation<GameState>,
  given: State<GameState> | Renderer,
  milliseconds = 0,
  tickProgress = 1,
): void {
  const game = 'plan' in source ? source : playable(source, hostOf(given))
  if ('plan' in game) return renderFrame(game, given as Renderer, milliseconds, tickProgress)
  const state = given as State<GameState>
  synchronous(game.draw?.(state, tickProgress), 'game.draw')
  if (game.systems?.draw) runGroup(game.systems, 'draw', state, hostOf(state).seen, gameRun(game, state).simulation)
  if (!game[sampleTick]) sharingRun(hostOf(state))?.flush()
}
