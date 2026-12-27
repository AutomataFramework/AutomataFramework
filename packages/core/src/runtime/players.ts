import type { Simulation } from '../engine/types.ts'
import { type Inputs, type SimulationHost, hostOf } from '../world/host.ts'
import type { State } from '../world/types.ts'

const absent = (input: Inputs[number] | undefined) => input?.away || input?.turned
const unchanged: readonly number[] = Object.freeze([])

/**
 * The ids that joined or left at the start of this tick, in place order.
 * @param simulation - Simulation tracking player arrivals.
 */
export const playersJoined = (simulation: Simulation): readonly number[] => hostOf(simulation.state).joined ?? unchanged
/**
 * Returns the IDs of players who left the simulation.
 * @param simulation - Simulation tracking departures.
 */
export const playersLeft = (simulation: Simulation): readonly number[] => hostOf(simulation.state).left ?? unchanged

/** Compare with the saved players, so stepping from a restored state gives the same changes. */
export function updatePlayers(
  state: Pick<State<unknown>, 'players' | 'places'>,
  inputs: Inputs,
  own: SimulationHost,
): void {
  if (state.places === undefined && !inputs.some(absent)) {
    own.joined = unchanged
    own.left = unchanged
    return
  }
  const places = state.places ?? state.players.length
  const joined: number[] = []
  const left: number[] = []
  for (let id = 0; id < places; id += 1) {
    const present = state.players.some((player) => player.id === id)
    if (absent(inputs[id])) {
      if (present) left.push(id)
    } else if (!present) joined.push(id)
  }
  own.joined = joined
  own.left = left
  if (!joined.length && !left.length) return
  state.players = state.players.filter(({ id }) => !absent(inputs[id]))
  for (const id of joined) state.players.push({ id })
  state.players.sort((first, second) => first.id - second.id)
  if (state.players.length < places) state.places = places
  else delete state.places
}
