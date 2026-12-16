/** A place or a move on a plane: the fields of `position2D`. */
export type Vector2D = { x: number; y: number }

/** The index of the place in `places` nearest to `from`: -1 for none, the first on a tie. */
export function nearestIndex2D(from: Vector2D, places: readonly Vector2D[]): number {
  let nearest = -1
  let least = Number.POSITIVE_INFINITY
  for (const [index, place] of places.entries()) {
    // Squared lengths order the same as lengths, with no square root.
    const across = place.x - from.x
    const down = place.y - from.y
    const squared = across * across + down * down
    if (squared < least) [nearest, least] = [index, squared]
  }
  return nearest
}
