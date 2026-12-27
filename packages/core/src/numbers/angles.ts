const turn = 2 * Math.PI
const quarter = Math.PI / 2

/** Compute the sine of an angle using the same series on every platform.
 * @param radians - Angle in radians.
 * @example `sine(halfTurn)`
 */
export function sine(radians: number): number {
  let angle = radians - Math.round(radians / turn) * turn
  if (angle > quarter) angle = Math.PI - angle
  else if (angle < -quarter) angle = -Math.PI - angle
  let term = angle
  let sum = angle
  for (let degree = 3; degree <= 23; degree += 2) {
    term *= -(angle * angle) / ((degree - 1) * degree)
    sum += term
  }
  return sum
}

/** Compute the cosine of an angle using the game's sine function.
 * @param radians - Angle in radians.
 * @example `cosine(halfTurn)`
 */
export const cosine = (radians: number): number => sine(radians + quarter)

function arcTangent(ratio: number): number {
  // Three half-angle reductions keep the series argument below 0.1.
  for (let count = 0; count < 3; count++) ratio /= 1 + Math.sqrt(1 + ratio * ratio)
  let term = ratio
  let sum = ratio
  for (let degree = 3; degree <= 23; degree += 2) {
    term *= -(ratio * ratio)
    sum += term / degree
  }
  return 8 * sum
}

/** Return the signed angle in radians from the positive horizontal axis.
 * @param vertical - Vertical component.
 * @param horizontal - Horizontal component.
 * @example `angleOf(direction.y, direction.x)`
 */
export function angleOf(vertical: number, horizontal: number): number {
  const height = vertical < 0 ? -vertical : vertical
  const width = horizontal < 0 ? -horizontal : horizontal
  const angle = height > width ? quarter - arcTangent(width / height) : width === 0 ? 0 : arcTangent(height / width)
  const direction = horizontal < 0 || 1 / horizontal === -Infinity ? Math.PI - angle : angle
  return vertical < 0 || 1 / vertical === -Infinity ? -direction : direction
}

/**
 * Computes the inverse cosine in radians.
 * @param value - Cosine between minus one and one.
 */
export const arcCosine = (value: number): number => angleOf(Math.sqrt((1 - value) * (1 + value)), value)
