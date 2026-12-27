import { clamp, type BlendSpace, type DeepReadonly } from '@automataframework/core'

type Space = DeepReadonly<BlendSpace>
type Point = { id: string; x: number; y: number }
type Edge = [Point, Point]
type Triangle = [Point, Point, Point]
type Position = Pick<Point, 'x' | 'y'>

function area(a: Position, b: Position, c: Position) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

export function triangulate(space: Space) {
  const points = space.points
    .map(({ id, x, y }) => ({ id, x, y: space.y ? (y ?? 0) : 0 }))
    .toSorted((a, b) => a.x - b.x || a.y - b.y)
    .filter((p, i, list) => !i || p.x !== list[i - 1]!.x || p.y !== list[i - 1]!.y)
  if (!points.length) throw Error('A blend space needs at least one point.')
  const triangles: Triangle[] = []
  const edges: Edge[] = []
  if (!space.y) return { triangles, edges, points }
  // Sweeping left to right, each popped hull vertex fills one triangle.
  // Keep collinear neighbours so a sample on the edge reaches every authored point.
  for (const side of [1, -1]) {
    const chain: Point[] = []
    for (const p of points) {
      while (chain.length >= 2 && side * area(chain.at(-2)!, chain.at(-1)!, p) < 0) {
        triangles.push([chain.at(-2)!, chain.pop()!, p])
      }
      chain.push(p)
    }
    for (let i = 1; i < chain.length; i++) edges.push([chain[i - 1]!, chain[i]!])
  }
  return { triangles, edges, points }
}

export function weights(
  space: Space,
  mesh: ReturnType<typeof triangulate>,
  x: number,
  y = 0,
): Readonly<Record<string, number>> {
  const query = { x, y: space.y ? y : 0 }
  const shares: Record<string, number> = Object.fromEntries(space.points.map((point) => [point.id, 0]))
  const { points } = mesh
  if (!space.y) {
    const next = points.findIndex((point) => point.x >= x)
    if (next <= 0) shares[(next === 0 ? points[0] : points.at(-1))!.id] = 1
    else {
      const left = points[next - 1]!,
        right = points[next]!
      const width = right.x - left.x
      const t = Number.isFinite(width) ? (x - left.x) / width : (x / 2 - left.x / 2) / (right.x / 2 - left.x / 2)
      shares[right.id] = t
      shares[left.id] = 1 - t
    }
    return shares
  }
  for (const [a, b, c] of mesh.triangles) {
    const total = area(a, b, c)
    const first = area(b, c, query) / total,
      second = area(c, a, query) / total,
      third = area(a, b, query) / total
    const sum = first + second + third
    if (first >= 0 && second >= 0 && third >= 0 && sum > 0 && Number.isFinite(sum)) {
      shares[a.id] = first / sum || 0
      shares[b.id] = second / sum || 0
      shares[c.id] = third / sum || 0
      return shares
    }
  }
  let nearest = Infinity
  let start = points[0]!,
    end = start,
    share = 0
  for (const [a, b] of mesh.edges) {
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = clamp(((query.x - a.x) * dx + (query.y - a.y) * dy) / (dx * dx + dy * dy))
    const u = query.x - a.x - t * dx,
      v = query.y - a.y - t * dy
    const distance = u * u + v * v
    if (distance < nearest) {
      nearest = distance
      start = a
      end = b
      share = t
    }
  }
  shares[end.id] = share
  shares[start.id] = 1 - share
  return shares
}

/**
 * Computes animation clip weights at a point in a blend space.
 * @param space - Clip layout to interpolate.
 * @param x - First blend coordinate.
 * @param y - Second coordinate for a two-dimensional blend.
 */
export function blendWeights(space: DeepReadonly<BlendSpace>, x: number, y?: number): Readonly<Record<string, number>> {
  return weights(space, triangulate(space), x, y)
}
