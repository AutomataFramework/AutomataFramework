import { type SimulationHost, createSimulationHost, type InsideHost } from '../world/host.ts'
import type { SimulationState } from '../engine/types.ts'
import type { Inputs, State } from '../runtime/game.ts'
import { type Serialized, restoreState, serialize } from '../runtime/serialize.ts'
import { cloneSnapshot } from './clone.ts'

/**
 * The state at one tick (Memento), with what the inputs of the tick before left behind (`seen` for `wasPressed`, the
 * presses for `takePress`), so play goes on from it exactly as it went.
 */
export type Memento<GameState = unknown> = {
  tick: number
  state: Serialized<GameState>
  loaded?: true
  now: Inputs
  seen: Inputs
  masked: string[][]
  frozenPresses: SimulationHost['frozenPresses']
  frozenCommands: SimulationHost['frozenCommands']
  presses: SimulationHost['presses']
}

export function mementoOf<GameState>(state: SimulationState<GameState>, own: SimulationHost): Memento<GameState> {
  const saved = {
    tick: state.tick,
    state: serialize(state),
    ...(own.loaded && { loaded: own.loaded }),
    now: own.now,
    seen: own.seen,
    masked: own.masked,
    frozenPresses: own.frozenPresses,
    frozenCommands: own.frozenCommands,
    presses: own.presses,
  }
  // snapshot already copied every trait. Only reuse entities added by serialize, never a field from the live state.
  const entities = saved.state.entities
  if (!entities || Object.hasOwn(state, 'entities')) return cloneSnapshot(saved)
  delete saved.state.entities
  const copy = cloneSnapshot(saved)
  copy.state.entities = entities
  return copy
}

export function restoreMemento<GameState>(saved: Memento<GameState>, own = createSimulationHost()): State<GameState> {
  const copy = cloneSnapshot(saved)
  const back = restoreState(copy.state, own)
  if (!back.ok) throw new Error(`A replay has a "${back.missing}" this game does not have.`)
  restoreInputs(copy, own)
  return back.state
}

export function restoreInputs(copy: Memento, own: SimulationHost) {
  if (!copy.loaded) (own as InsideHost).loaded = undefined
  own.now = copy.now
  own.seen = copy.seen ?? copy.now
  own.masked = copy.masked ?? []
  own.frozenPresses = copy.frozenPresses ?? []
  own.frozenCommands = copy.frozenCommands ?? []
  own.presses = copy.presses
}
