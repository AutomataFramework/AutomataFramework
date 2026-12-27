import type { Vector2D } from '@automataframework/core'
import { blockSide, type Tilemap2D } from '../../scene/tilemap.ts'
import type { Edge } from '../shaders/projection.ts'
import { cell, contours, type Layer } from './contours.ts'

type View = { x: number; y: number; scale: number; plane: number; pixelArt?: boolean }
type Walls = { layers?: readonly string[]; litInside?: boolean }

export function solidCell(map: Tilemap2D, layer: Layer, x: number, y: number) {
  return map.solid?.[cell(layer, x, y)] === 'solid'
}

// Open just the source cell. Splitting a joined wall must leave both ends blocking.
function aperture(edges: Edge[], left: number, top: number, right: number, bottom: number) {
  const result: (Edge | undefined)[] = edges.slice()
  const sides: Edge[] = [
    [left, top, right, top],
    [right, top, right, bottom],
    [right, bottom, left, bottom],
    [left, bottom, left, top],
  ]
  for (const [x, y, u, v] of sides) {
    const index = edges.findIndex(
      ([a, b, c, d]) =>
        (x === u ? a === x && c === x && (v - y) * (d - b) > 0 : b === y && d === y && (u - x) * (c - a) > 0) &&
        Math.min(a, c) <= Math.min(x, u) &&
        Math.max(a, c) >= Math.max(x, u) &&
        Math.min(b, d) <= Math.min(y, v) &&
        Math.max(b, d) >= Math.max(y, v),
    )
    if (index < 0) {
      // A missing side was shared with the next tile. Its face now bounds the opening.
      result.push([u, v, x, y])
      continue
    }
    const [a, b, c, d] = edges[index]!
    result[index] = a === x && b === y ? undefined : [a, b, x, y]
    if (c !== u || d !== v) result.push([u, v, c, d])
  }
  return result
}

export function tileShapes() {
  const read = contours()
  return (id: string, walls: Walls, map: Tilemap2D, place: (plane?: string) => View) => {
    let number = 0
    return map.layers.flatMap((layer) => {
      if (walls.layers && !walls.layers.includes(layer.id)) return []
      const at = place(layer.plane)
      const size = map.tileSize * at.scale
      const snap = (value: number) => (at.pixelArt ? Math.round(value) : value)
      const across = (x: number) => snap(at.x + x * size)
      const down = (y: number) => snap(at.y + y * size)
      return read(map, layer).map(({ block: { left, top }, edges: runs }) => {
        const edges = runs.map(([x, y, u, v]): Edge => [across(x), down(y), across(u), down(v)])
        const bounds = {
          left: across(left),
          top: down(top),
          right: across(left + blockSide),
          bottom: down(top + blockSide),
        }
        function forLight(light: Vector2D) {
          const x = Math.floor((light.x - at.x) / size)
          const y = Math.floor((light.y - at.y) / size)
          if (x < left || x >= left + blockSide || y < top || y >= top + blockSide || !solidCell(map, layer, x, y))
            return edges
          return aperture(edges, across(x), down(y), across(x + 1), down(y + 1))
        }
        return {
          id,
          block: number++,
          plane: at.plane,
          edges,
          bounds,
          winding: walls.litInside ? 1 : 0,
          invalid: false,
          forLight,
        }
      })
    })
  }
}
