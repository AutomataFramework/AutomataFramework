// Sine, cosine and arctangent from + - * / and the square root only. Those give the same bits in every engine (the
// browser's and Node's), while `Math.sin` and its kin may differ in the last bit, so a replay could drift.

const tau = 6.283185307179586
const half = 1.5707963267948966

function sinNear(x: number): number {
  // Taylor series, good to about 1e-15 for |x| up to a quarter turn.
  const x2 = x * x
  let term = x
  let sum = x
  for (let n = 1; n < 12; n += 1) {
    term = (-term * x2) / ((2 * n) * (2 * n + 1))
    sum += term
  }
  return sum
}

/** The sine of `x` radians. */
export function sin(x: number): number {
  let r = x - Math.round(x / tau) * tau
  if (r > half) r = Math.PI - r
  else if (r < -half) r = -Math.PI - r
  return sinNear(r)
}

/** The cosine of `x` radians. */
export const cos = (x: number): number => sin(x + half)

function atan(x: number): number {
  // Halve the angle twice (atan x = 2 atan(x / (1 + sqrt(1 + x²)))), then a short series.
  let y = x
  let times = 1
  for (let n = 0; n < 3; n += 1) {
    y = y / (1 + Math.sqrt(1 + y * y))
    times *= 2
  }
  const y2 = y * y
  let term = y
  let sum = y
  for (let n = 1; n < 12; n += 1) {
    term = -term * y2
    sum += term / (2 * n + 1)
  }
  return sum * times
}

/** The angle, in radians from -π to π, of the point (`x`, `y`). */
export function atan2(y: number, x: number): number {
  if (x > 0) return atan(y / x)
  if (x < 0) return y >= 0 ? atan(y / x) + Math.PI : atan(y / x) - Math.PI
  return y > 0 ? half : y < 0 ? -half : 0
}
