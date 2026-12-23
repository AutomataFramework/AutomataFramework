import type { Simulation, SimulationState } from '../engine/types.ts'
import { type SavedRun, runOf, saveRun, simulationOf } from '../simulation/run.ts'
import { runParts } from './parts.ts'
import { clearInputs, context } from '../world/context.ts'
import { type Entities, entitiesOf, restore, snapshot } from '../world/snapshot.ts'
import { type State, attach } from './game.ts'

/** A state as the hash, a save, `tools play` and `__automata.state()` see it. */
export type Serialized<GameState> = Omit<State<GameState>, 'world' | 'store'> & { entities?: Entities }

/**
 * The one way a state becomes JSON. The world joins as `entities` only when it has an entity, so a game with an
 * empty world gives the very same text (and hash) as before worlds existed.
 */
export function serialize<GameState>(state: State<GameState>): Serialized<GameState>
export function serialize<GameState>(state: SimulationState<GameState> | Simulation<GameState>): SavedRun<GameState>
export function serialize<GameState>(value: Simulation<GameState> | SimulationState<GameState>): SavedRun<GameState> {
  if ('plan' in value) return runOf(value).save()
  if (saveRun in value) return (value[saveRun] as () => SavedRun<GameState>)()
  const state = value as State<GameState>
  runParts(state, 'save')
  const world = (state as Partial<State<GameState>>).world
  if (world === undefined || entitiesOf(world).length === 0) return { ...state }
  return { ...state, entities: snapshot(world) }
}

/**
 * The one way back from JSON (a load, a replay's jump): the running game's world takes `saved`'s things, and the world
 * and the store go back on the state. Presses, a checkpoint and a slow moment asked before it never count after it.
 * Fails, changing no thing, when `saved` has a kind of thing this game no longer has.
 */
type Restored<Value> = { ok: true; state: Value } | { ok: false; missing: string }
export function restoreState<GameState>(
  saved: SavedRun<GameState>,
  simulation: Simulation<GameState>,
): Restored<SimulationState<GameState>>
export function restoreState<GameState>(saved: Serialized<GameState>): Restored<State<GameState>>
export function restoreState<GameState>(
  saved: SavedRun<GameState>,
  simulation?: Simulation<GameState>,
): Restored<SimulationState<GameState>> {
  if (simulation) return runOf(simulation).load(saved)
  const { entities, ...rest } = saved
  const own = context()
  const back = restore(own.world, entities ?? [])
  if (!back.ok) return back
  const active = simulationOf(own)
  if (active) {
    const run = runOf(active)
    if (!run.correcting) run.invalidate()
    run.clearEffects()
  }
  clearInputs(own, true)
  const state = attach<GameState>(rest)
  runParts(state, 'load')
  return { ok: true, state }
}
