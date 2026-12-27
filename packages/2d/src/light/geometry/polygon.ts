import { clamp, type Vector2D } from '@automataframework/core'
import type { Occluder2D } from '../../composition/types.ts'
import type { Edge } from '../shaders/projection.ts'

export type Placement = Vector2D & { rotation: number; scale: number; plane: number; pixelArt?: boolean }
export type Shape = ReturnType<typeof polygon> & { forLight?(light: Vector2D): (Edge | undefined)[] }

export function polygon(id: string, shape: Occluder2D, at: Placement, block = 0) {
  const radians = (at.rotation * Math.PI) / 180
  const cosine = Math.cos(radians) * at.scale,
    sine = Math.sin(radians) * at.scale
  const snap = (value: number) => (at.pixelArt ? Math.round(value) : value)
  const points = shape.polygon.map(({ x, y }) => ({
    x: snap(at.x + x * cosine - y * sine),
    y: snap(at.y + x * sine + y * cosine),
  }))
  const edges: Edge[] = points.map(({ x, y }, index) => {
    const next = points[(index + 1) % points.length]!
    return [x, y, next.x, next.y]
  })
  const area = edges.reduce((sum, [x, y, u, v]) => sum + x * v - y * u, 0)
  const winding = shape.litInside && area && !crosses(edges) ? Math.sign(area) : 0
  const xs = points.map((point) => point.x),
    ys = points.map((point) => point.y)
  const bounds = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
  return { id, block, plane: at.plane, edges, bounds, winding, invalid: shape.litInside && !winding }
}

function side([x, y, u, v]: Edge, a: number, b: number) {
  return (u - x) * (b - y) - (v - y) * (a - x)
}

function crosses(edges: Edge[]) {
  return edges.some((edge, index) =>
    edges.some((other, next) => {
      if (next <= index + 1 || (!index && next === edges.length - 1)) return false
      const [x, y, u, v] = edge,
        [a, b, c, d] = other
      if (
        Math.max(x, u) < Math.min(a, c) ||
        Math.max(a, c) < Math.min(x, u) ||
        Math.max(y, v) < Math.min(b, d) ||
        Math.max(b, d) < Math.min(y, v)
      )
        return false
      return side(edge, a, b) * side(edge, c, d) <= 0 && side(other, x, y) * side(other, u, v) <= 0
    }),
  )
}

function squared([x, y, u, v]: Edge) {
  const dx = u - x,
    dy = v - y
  const length = dx * dx + dy * dy
  const t = length ? clamp(-(x * dx + y * dy) / length) : 0
  return (x + t * dx) ** 2 + (y + t * dy) ** 2
}

// Indices survive culling so a segment shared by lights counts just once against the cap.
export function blockers(
  shape: Shape,
  light: Vector2D & { radius: number; plane: number },
  note?: (message: string) => void,
) {
  const edges = new Map<number, Edge>()
  if (shape.plane !== light.plane) return edges
  if (shape.invalid) note?.('Ignoring litInside for crossing or zero-area polygon ' + shape.id + '.')
  const ignore = () => {
    note?.('Ignoring occluder ' + shape.id + ' for a light inside or within one pixel of it.')
    edges.clear()
    return edges
  }
  let inside = false
  const source = shape.forLight?.(light) ?? shape.edges
  for (const [index, segment] of source.entries()) {
    if (!segment) continue
    const [a, b, c, d] = segment
    const edge: Edge = [a - light.x, b - light.y, c - light.x, d - light.y]
    const [x, y, u, v] = edge
    const distance = squared(edge)
    if (!shape.forLight && distance <= 1) return ignore()
    if (!shape.forLight && y > 0 !== v > 0 && x - (y * (u - x)) / (v - y) > 0) inside = !inside
    if (distance < light.radius ** 2 && shape.winding * side(edge, 0, 0) >= 0) edges.set(index, edge)
  }
  return inside ? ignore() : edges
}
