const filterType = { none: 0, sub: 1, up: 2, average: 3 } as const

const distance = (value: number) => (value < 0 ? -value : value)
export function predictor(filter: number, left: number, above: number, corner: number) {
  if (filter === filterType.none) return 0
  if (filter === filterType.sub) return left
  if (filter === filterType.up) return above
  if (filter === filterType.average) return Math.floor((left + above) / 2)
  const a = distance(above - corner),
    b = distance(left - corner),
    c = distance(left + above - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? above : corner
}
