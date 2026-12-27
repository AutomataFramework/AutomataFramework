import type { Simulation, SimulationState } from '../engine/types.ts'
import { type SavedRun, runOf, saveRun, simulationOf } from '../simulation/run.ts'
import { loadedState, savedState } from '../tweens/saved.ts'
import { clearInputs, attachedHost, type SimulationHost, createSimulationHost } from '../world/host.ts'
import type { Entities } from '../snapshot/snapshot.ts'
import { type State, attach, sharingRun } from './game.ts'

/** A state as the hash, a save, `tools play` and `__automata.state()` see it. */
export type Serialized<GameState> = Omit<State<GameState>, 'world'> & { entities?: Entities }
/**
 * Omit empty entity lists to preserve the JSON and hashes of games without entities.
 * @param state - Run state to encode.
 */
export function serialize<GameState>(state: State<GameState>): Serialized<GameState>
export function serialize<GameState>(state: SimulationState<GameState> | Simulation<GameState>): SavedRun<GameState>
export function serialize<GameState>(value: Simulation<GameState> | SimulationState<GameState>): SavedRun<GameState> {
  if ('plan' in value) return runOf(value).save()
  if (saveRun in value) return (value[saveRun] as () => SavedRun<GameState>)()
  const state = value as State<GameState>
  const own = attachedHost(state)
  if (!own) return { ...state }
  sharingRun(own)?.saveShared(state)
  return savedState(state, own)
}
/** Restore saved entities and discard earlier presses, checkpoint requests and slow motion.
 * Unknown entity kinds leave the running game unchanged. */
type Restored<Value> = { ok: true; state: Value } | { ok: false; missing: string }
/**
 * Restores saved state into a simulation or host.
 * @param saved - Saved run or serialised state.
 * @param simulation - Existing simulation to restore.
 * @param host - Host for a restored run.
 */
export function restoreState<GameState>(
  saved: SavedRun<GameState>,
  simulation: Simulation<GameState>,
): Restored<SimulationState<GameState>>
export function restoreState<GameState>(saved: Serialized<GameState>, host?: SimulationHost): Restored<State<GameState>>
export function restoreState<GameState>(
  saved: SavedRun<GameState>,
  simulation?: Simulation<GameState> | SimulationHost,
): Restored<SimulationState<GameState>> {
  if (simulation && 'plan' in simulation && 'state' in simulation) return runOf(simulation).load(saved)
  const own = simulation ?? createSimulationHost()
  const back = loadedState(saved, own)
  if (!back.ok) return back
  const active = simulationOf(own)
  if (active) {
    const run = runOf(active)
    if (!run.correcting) run.invalidate()
    run.forget()
  }
  clearInputs(own, true)
  const state = attach<GameState>(back.state as SimulationState<GameState>, own)
  sharingRun(own)?.restoreShared(state)
  return { ok: true, state }
}
