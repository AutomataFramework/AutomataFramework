export function retroLit(level: number, sun: number, cosine: number, glow = 0) {
  return Math.max(glow, level + (1 - level) * sun * Math.max(0, cosine))
}
