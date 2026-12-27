import { hashJson } from '../lib/hash-json.ts'
import type { Simulation, SimulationState } from '../engine/types.ts'
import { type Serialized, serialize } from '../runtime/serialize.ts'

/**
 * A 64-bit FNV-1a of the state's JSON (`serialize`) with its keys sorted, as 16 hex digits. The same state always gives the same text.
 * @param state - Game state to fingerprint.
 */
export function hashState(state: SimulationState | Simulation): string {
  return hashSerialized(typeof state === 'object' && state !== null ? serialize(state) : state)
}

export function hashSerialized(saved: Serialized<unknown>): string {
  return hashJson(saved)
}
