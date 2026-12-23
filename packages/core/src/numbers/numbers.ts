/** `value` kept between `least` and `most` (0 and 1 when not given). */
export function clamp(value: number, least = 0, most = 1): number {
  if (value < least) return least
  return value > most ? most : value
}

/** The number `share` of the way from `from` to `to`: exactly `from` at 0 and exactly `to` at 1. */
export function lerp(from: number, to: number, share: number): number {
  return from * (1 - share) + to * share
}

/** How far `value` is from `from` toward `to`, as a share (not clamped); 0 when `from` equals `to`. */
export function inverseLerp(from: number, to: number, value: number): number {
  return from === to ? 0 : (value - from) / (to - from)
}

export const smoothStep = (share: number) => share * share * (3 - 2 * share)
