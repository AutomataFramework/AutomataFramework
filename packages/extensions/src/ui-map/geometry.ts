import { clamp, type Vector2D } from '@automataframework/core'
import { edgePoint2D } from '@automataframework/shell/kit'
import type { PathsFile } from '../paths/schema.ts'
type Size = { x?: number; y?: number; width: number; height: number }

export function pathSize(grid: PathsFile['grid'], nodes: Map<string, Vector2D>) {
  if (grid) return { width: grid.rows[0]!.length * grid.cellSize, height: grid.rows.length * grid.cellSize }
  const extent = (axis: 'x' | 'y') => Math.max(1, ...Array.from(nodes.values(), (one) => one[axis]))
  return { width: extent('x'), height: extent('y') }
}

const style = ({ x, y }: Vector2D) => 'left:' + x + 'px;top:' + y + 'px'

export function projection(width: number, height: number, size: Size, inset: number, zoom: number, center?: Vector2D) {
  const inner = {
    left: inset,
    top: inset,
    width: Math.max(0, width - 2 * inset),
    height: Math.max(0, height - 2 * inset),
  }
  const scale = clamp(Math.min(inner.width / size.width, inner.height / size.height), 0.001, Infinity) * zoom
  const origin = center ?? { x: (size.x ?? 0) + size.width / 2, y: (size.y ?? 0) + size.height / 2 }
  const left = width / 2 - origin.x * scale,
    top = height / 2 - origin.y * scale
  const screen = ({ x, y }: Vector2D) => ({ x: left + x * scale, y: top + y * scale })
  return {
    transform: `translate(${left} ${top}) scale(${scale})`,
    world: (x = width / 2, y = height / 2) => ({ x: (x - left) / scale, y: (y - top) / scale }),
    at(point: Vector2D) {
      const { x, y } = screen(point)
      return x < inset - 0.01 || y < inset - 0.01 || x > width - inset + 0.01 || y > height - inset + 0.01
        ? 'display:none'
        : style({ x, y })
    },
    flag(point: Vector2D) {
      const edge = edgePoint2D(inner, { x: width / 2, y: height / 2 }, screen(point))
      return { style: style(edge), rotation: edge.inside ? undefined : (edge.angle * 180) / Math.PI }
    },
  }
}
