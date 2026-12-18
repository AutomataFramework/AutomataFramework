import type { Seat, State } from '@automataframework/core'

/** Keep gaps by place number. Old saves without a device still offer every saved player a place. */
export function savedSeats(state: Pick<State<unknown>, 'players' | 'places'>, seats?: readonly Seat[]): Seat[] {
  const result = Array<Seat>(state.places ?? state.players.length).fill(null)
  for (const { id } of state.players) result[id] = seats?.[id] ?? {}
  return result
}
