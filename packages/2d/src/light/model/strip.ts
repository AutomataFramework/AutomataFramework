import { texel, type clip } from './projection.ts'

export function stripOf(pieces: NonNullable<ReturnType<typeof clip>>[], radius: number, shadowMapWidth: number) {
  const width = shadowMapWidth / 4
  const depths = new Float64Array(shadowMapWidth).fill(radius)
  for (const { face, low, high, start, end } of pieces) {
    // The perspective camera interpolates reciprocal distance across the widened quad.
    for (let column = low; column < high; column++) {
      const share = (column + 0.5 - low) / (high - low)
      const distance = 1 / (1 / start + share * (1 / end - 1 / start))
      const index = face * width + column
      depths[index] = Math.min(depths[index]!, distance)
    }
  }
  return (x: number, y: number) => {
    const at = texel(x, y, width)
    if (!at) return { face: 0, column: 0, blocker: radius, shadow: false }
    const { face, column, depth } = at
    const blocker = depths[face * width + column]!
    return { face, column, blocker, shadow: depth > blocker + 0.5 }
  }
}
