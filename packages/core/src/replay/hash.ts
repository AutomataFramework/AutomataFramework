import { hashJson } from '../lib/hash-json.ts'
import type { State } from '../runtime/game.ts'
import { type Serialized, serialize } from '../runtime/serialize.ts'

/** A 64-bit FNV-1a of the state's JSON (`serialize`) with its keys sorted, as 16 hex digits. The same state always gives the same text. */
export function hashState(state: State<unknown>): string {
  return hashSerialized(typeof state === 'object' && state !== null ? serialize(state) : state)
}

export function hashSerialized(saved: Serialized<unknown>): string {
  return hashJson(saved)
}
