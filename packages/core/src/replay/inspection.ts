import { hashState } from './hash.ts'
import { serialize } from '../runtime/serialize.ts'
import type { SimulationState } from '../engine/types.ts'
import type { Inputs } from '../world/host.ts'

/**
 * Synchronous operations shared by the browser test API and the remote dispatcher.
 * @param read - Retrieves the active simulation state.
 * @param hold - Sets or clears held inputs.
 */
export function inspectionClient<GameState>(
  read: () => SimulationState<GameState> | undefined,
  hold: (inputs: Inputs | null) => void,
) {
  return {
    state() {
      const state = read()
      return state && serialize(state)
    },
    hash() {
      const state = read()
      return state ? hashState(state) : ''
    },
    feed: hold,
  }
}
