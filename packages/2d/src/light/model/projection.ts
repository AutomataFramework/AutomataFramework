// Shared upper bound of the light uniforms and the processor's selection.
export const capacity = 32

// A face keeps the sign of the transverse coordinate, even on the negative axes.
export type Edge = readonly [number, number, number, number]

export function texel(x: number, y: number, width: number) {
  const horizontal = Math.abs(x) >= Math.abs(y)
  const depth = Math.max(Math.abs(x), Math.abs(y))
  if (!depth) return
  const face = horizontal ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3
  const place = (horizontal ? y : x) / depth
  const column = Math.min(width - 1, Math.floor(((1 + place) * width) / 2))
  return { face, column, depth }
}

export function clip([x, y, endX, endY]: Edge, face: number, width: number) {
  const sign = face < 2 ? 1 : -1
  const [start, side] = face % 2 ? [y * sign, x] : [x * sign, y]
  const [end, other] = face % 2 ? [endY * sign, endX] : [endX * sign, endY]
  let from = 0
  let to = 1
  for (const [a, b] of [
    [start - 1, end - 1],
    [start - side, end - other],
    [start + side, end + other],
  ] as const) {
    if (a < 0 && b < 0) return
    if (a < 0) from = Math.max(from, a / (a - b))
    if (b < 0) to = Math.min(to, a / (a - b))
  }
  if (from >= to || x * endY === y * endX) return
  function project(fraction: number) {
    const depth = start + (end - start) * fraction
    const place = (side + (other - side) * fraction) / depth
    return { depth, column: ((place + 1) * width) / 2 }
  }
  const first = project(from),
    last = project(to)
  const [left, right] = first.column < last.column ? [first, last] : [last, first]
  const low = Math.max(0, Math.floor(left.column))
  const high = Math.min(width, Math.ceil(right.column))
  if (low < high && left.column !== right.column) return { face, low, high, start: left.depth, end: right.depth }
}
