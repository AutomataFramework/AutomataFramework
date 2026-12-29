import { clamp } from '@automataframework/core'

function knot(depth: number, frequency: number, dampingRatio: number, initialResponse: number, cap: number) {
  return Object.freeze({ depth, frequency, dampingRatio, initialResponse, cap })
}

export const curves = Object.freeze({
  hair: Object.freeze([
    knot(0, 14, 1.15, 0.2, 0.004),
    knot(1 / 3, 7.5, 0.85, 0, 0.018),
    knot(2 / 3, 4.5, 0.68, -0.1, 0.036),
    knot(1, 3, 0.55, -0.2, 0.055),
  ]),
  // Free edges include the neckline, where the collar stand overlaps the coat by 3 mm.
  hem: Object.freeze([knot(0, 10, 1, 0.1, 0.003), knot(1, 3.8, 0.62, -0.15, 0.003)]),
  soft: Object.freeze([knot(0, 9, 0.95, 0.1, 0.005)]),
})

export function response(curve: typeof curves.hair, depth: number) {
  for (let i = 1; i < curve.length; i++) {
    const left = curve[i - 1]!,
      right = curve[i]!
    if (depth >= right.depth) continue
    const grade = clamp((depth - left.depth) / (right.depth - left.depth))
    const mix = (a: number, b: number) => a + (b - a) * grade
    return knot(
      depth,
      mix(left.frequency, right.frequency),
      mix(left.dampingRatio, right.dampingRatio),
      mix(left.initialResponse, right.initialResponse),
      mix(left.cap, right.cap),
    )
  }
  return curve.at(-1)!
}
