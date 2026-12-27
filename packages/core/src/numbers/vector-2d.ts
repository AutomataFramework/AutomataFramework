import { lerp } from './numbers.ts'

/** A place or a move on a plane: the fields of `position2D`. */
export type Vector2D = { x: number; y: number }

// Each call that gives a vector takes a last, optional `into` to write in place (Data Locality: no new object a tick
// where the caller gives one). It may be one of the inputs.
const put = (x: number, y: number, into: Vector2D = { x: 0, y: 0 }): Vector2D => {
  into.x = x
  into.y = y
  return into
}

/**
 * Adds two planar vectors.
 * @param one - First vector.
 * @param two - Second vector.
 * @param into - Optional destination vector.
 */
export const add2D = (one: Vector2D, two: Vector2D, into?: Vector2D): Vector2D =>
  put(one.x + two.x, one.y + two.y, into)
/**
 * Subtracts the second planar vector from the first.
 * @param one - Starting vector.
 * @param two - Vector to subtract.
 * @param into - Optional destination vector.
 */
export const subtract2D = (one: Vector2D, two: Vector2D, into?: Vector2D): Vector2D =>
  put(one.x - two.x, one.y - two.y, into)
/**
 * Scales both components of a planar vector.
 * @param vector - Source vector.
 * @param by - Scale factor.
 * @param into - Optional destination vector.
 */
export const scale2D = (vector: Vector2D, by: number, into?: Vector2D): Vector2D =>
  put(vector.x * by, vector.y * by, into)
/**
 * Interpolates between two planar positions.
 * @param from - Starting position.
 * @param to - End position.
 * @param share - Fraction towards the end.
 * @param into - Optional destination vector.
 */
export const lerp2D = (from: Vector2D, to: Vector2D, share: number, into?: Vector2D): Vector2D =>
  put(lerp(from.x, to.x, share), lerp(from.y, to.y, share), into)

// A square root, never `Math.hypot`, whose last digit may differ between browser engines.
const lengthOf = (x: number, y: number): number => Math.sqrt(x * x + y * y)
/**
 * Measures a planar vector's length.
 * @param vector - Vector to measure.
 */
export const length2D = (vector: Vector2D): number => lengthOf(vector.x, vector.y)
/**
 * Returns the squared distance between two planar points.
 * @param one - First position.
 * @param two - Second position.
 */
export function distanceSquared2D(one: Vector2D, two: Vector2D): number {
  const across = one.x - two.x
  const down = one.y - two.y
  return across * across + down * down
}
/** Measure straight-line distance in the units of the two points.
 * @param one - Starting point.
 * @param two - End point.
 * @example `distance2D(player, coin)`
 */
export const distance2D = (one: Vector2D, two: Vector2D): number => lengthOf(one.x - two.x, one.y - two.y)

/**
 * `vector` at length 1, the same way; a zero vector stays zero.
 * @param vector - Direction to normalise.
 * @param into - Optional destination vector.
 */
export function normalize2D(vector: Vector2D, into?: Vector2D): Vector2D {
  const length = length2D(vector)
  return length === 0 ? put(0, 0, into) : put(vector.x / length, vector.y / length, into)
}

/** Shorten a vector only when it exceeds the given length.
 * @param vector - Movement or direction to limit.
 * @param most - Maximum length.
 * @param into - Optional vector to reuse for the result.
 * @example `clampLength2D({ x, y }, 1)`
 */
export function clampLength2D(vector: Vector2D, most: number, into?: Vector2D): Vector2D {
  const length = length2D(vector)
  return length > most ? scale2D(vector, most / length, into) : put(vector.x, vector.y, into)
}

/**
 * `step` from `from` toward `to`, never past it: exactly `to` when the step reaches it.
 * @param from - Starting position.
 * @param to - Destination position.
 * @param step - Maximum distance to move.
 * @param into - Optional destination vector.
 */
export function moveToward2D(from: Vector2D, to: Vector2D, step: number, into?: Vector2D): Vector2D {
  const [across, down] = [to.x - from.x, to.y - from.y]
  const away = lengthOf(across, down)
  if (away <= step) return put(to.x, to.y, into)
  return put(from.x + (across * step) / away, from.y + (down * step) / away, into)
}

/**
 * The index of the place in `places` nearest to `from`: -1 for none, the first on a tie.
 * @param from - Search origin.
 * @param places - Candidate positions.
 */
export function nearestIndex2D(from: Vector2D, places: readonly Vector2D[]): number {
  let nearest = -1
  let least = Number.POSITIVE_INFINITY
  for (const [index, place] of places.entries()) {
    // Squared lengths order the same as lengths, with no square root.
    const squared = distanceSquared2D(from, place)
    if (squared < least) [nearest, least] = [index, squared]
  }
  return nearest
}
