import { clamp, lerp } from './numbers.ts'

// anime.js's names, so screens and games say the same words. Polynomials only: a trig, power or exponent call may
// differ in its last digit between browser engines, which would split a replay.
const back = 1.70158
/** Maps easing names to progress curves. */
export const eases = {
  linear: (share: number) => share,
  inQuad: (share: number) => share * share,
  outQuad: (share: number) => share * (2 - share),
  inOutQuad: (share: number) => (share < 0.5 ? 2 * share * share : 1 - 2 * (1 - share) * (1 - share)),
  inCubic: (share: number) => share * share * share,
  outCubic: (share: number) => 1 - (1 - share) * (1 - share) * (1 - share),
  inOutCubic: (share: number) =>
    share < 0.5 ? 4 * share * share * share : 1 - 4 * (1 - share) * (1 - share) * (1 - share),
  // Goes a little past the end, then settles on it.
  outBack: (share: number) => 1 + (share - 1) * (share - 1) * ((back + 1) * (share - 1) + back),
}
/** Names an available easing curve. */
export type EaseName = keyof typeof eases

/**
 * The curve `name` at `share`, clamped to 0 to 1 first (Strategy: the curve is picked by name). Exactly 0 and 1 at the ends.
 * @param name - Curve to sample.
 * @param share - Progress through the curve.
 */
export function ease(name: EaseName, share: number): number {
  const kept = clamp(share)
  if (kept === 0 || kept === 1) return kept
  return eases[name](kept)
}

/**
 * The number `share` of the way from `from` to `to`, along the curve `name`: a timer's share, an ease and a `lerp`.
 * @param from - Starting value.
 * @param to - End value.
 * @param share - Transition progress.
 * @param name - Easing curve.
 */
export function tween(from: number, to: number, share: number, name: EaseName = 'linear'): number {
  return lerp(from, to, ease(name, share))
}
