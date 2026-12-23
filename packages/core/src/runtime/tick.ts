import { runParts } from './parts.ts'
import { type Command, type Context, context } from '../world/context.ts'
import { type Game, type Inputs, type State, attach, setInputs } from './game.ts'
import { updatePlayers } from './players.ts'
import { runGroup } from './system-groups.ts'

/** Apply a held local menu press immediately, keeping its values for the next recorded tick. */
export function runCommandsNow<GameState>(
  game: Game<GameState>,
  state: State<GameState>,
  player: number,
  commands: readonly Command[],
): void {
  if (!commands.length || !game.command || state.outcome || !state.players.some(({ id }) => id === player)) return
  const { pending } = context()
  const kept = pending.get(player) ?? []
  for (const command of commands) {
    if (state.outcome) break
    kept.push(structuredClone(command))
    game.command(state, command, player)
  }
  pending.set(player, kept)
}

export function withRunCommands(inputs: Inputs, own: Context = context()): Inputs {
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

/**
 * One fixed tick with `inputs` as the ones `isDown` reads: the `input` group, the `update` group, the game's `update`,
 * then the game's parts and the `late` group. The browser calls this 60 times a second. Nothing runs once the game has an outcome.
 */
export function step<GameState>(game: Game<GameState>, state: State<GameState>, inputs: Inputs): State<GameState> {
  const own = context()
  let held: boolean[] | undefined
  if (game.holds) {
    for (const { id } of state.players) if (game.holds(state, id)) (held ??= [])[id] = true
  }
  setInputs(inputs, held)
  const { seen } = own
  const skip = own.recorded?.inputs === inputs ? own.recorded.counts : []
  delete own.recorded
  if (game.command && !state.outcome) {
    for (const { id } of state.players) {
      const commands = inputs[id]?.commands
      if (!commands) continue
      for (const command of commands.slice(skip[id] ?? 0)) {
        if (state.outcome) return state
        game.command(state, command, id)
      }
    }
  }
  if (state.outcome !== null) return state
  updatePlayers(state, seen)
  runGroup(game.systems, 'input', state, seen)
  runGroup(game.systems, 'update', state, seen)
  const returned = game.update(state, seen)
  // A game that returns a copy (`{ ...state }`) drops the world and the store, which are kept out of the JSON; put
  // them back, and set the store from the copy so it never goes stale.
  const next = Object.hasOwn(returned, 'store') ? returned : attach(returned)
  runParts(next, 'step')
  runGroup(game.systems, 'late', next, seen)
  next.tick += 1
  return next
}

/**
 * One drawn frame of the game: its own `draw`, then the `draw` group, so a background the game clears to stays under
 * its things. Not in the hash. The inputs are the last tick's.
 */
export function drawFrame<GameState>(game: Game<GameState>, state: State<GameState>): void {
  game.draw?.(state)
  runGroup(game.systems, 'draw', state, context().seen)
}
