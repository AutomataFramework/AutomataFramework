/** Which devices feed a place. An empty object takes touch alone. Null means nobody is there. */
export type Seat = { pad?: number; keys?: number; mouse?: boolean } | null

/** Without a seating plan each player has their own pad and key set, and the first has the mouse. */
export function seatAt(seats: readonly Seat[] | undefined, player: number): Seat {
  if (seats) return seats[player] ?? null
  return { pad: player, keys: player, mouse: player === 0 }
}
