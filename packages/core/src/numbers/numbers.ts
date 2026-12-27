/** Keep a number within an inclusive range.
 * @param value - Number to limit.
 * @param least - Lower bound, defaulting to zero.
 * @param most - Upper bound, defaulting to one.
 * @example `clamp(player.x, 0, 320)`
 */
export function clamp(value: number, least = 0, most = 1): number {
  if (value < least) return least
  return value > most ? most : value
}

/**
 * The number `share` of the way from `from` to `to`: exactly `from` at 0 and exactly `to` at 1.
 * @param from - Starting value.
 * @param to - End value.
 * @param share - Fraction towards the end.
 */
export function lerp(from: number, to: number, share: number): number {
  return from * (1 - share) + to * share
}

/**
 * How far `value` is from `from` toward `to`, as a share (not clamped); 0 when `from` equals `to`.
 * @param from - Start of the interval.
 * @param to - End of the interval.
 * @param value - Position in the interval.
 */
export function inverseLerp(from: number, to: number, value: number): number {
  return from === to ? 0 : (value - from) / (to - from)
}

/**
 * Applies a smooth cubic transition to a fraction.
 * @param share - Progress through the transition.
 */
export const smoothStep = (share: number) => share * share * (3 - 2 * share)

/**
 * One coordinate of the Catmull-Rom segment from b to c, with neighbours a and d.
 * @param a - Previous control value.
 * @param b - Segment start.
 * @param c - Segment end.
 * @param d - Next control value.
 * @param fraction - Progress along the segment.
 */
export function curveComponent(a: number, b: number, c: number, d: number, fraction: number): number {
  return b + 0.5 * fraction * (c - a + fraction * (2 * a - 5 * b + 4 * c - d + fraction * (3 * (b - c) + d - a)))
}
